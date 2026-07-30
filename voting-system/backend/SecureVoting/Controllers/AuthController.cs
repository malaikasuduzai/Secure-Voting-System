using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SecureVoting.Data;
using SecureVoting.Models;
using SecureVoting.Models.Dtos;
using SecureVoting.Services;

namespace SecureVoting.Controllers
{
    [ApiController]
    [Route("api/auth")]
    public class AuthController : ControllerBase
    {
        private readonly AppDbContext _db;
        private readonly TokenService _tokenService;
        private readonly AuditService _audit;
        private readonly EmailService _email;

        public AuthController(AppDbContext db, TokenService tokenService, AuditService audit, EmailService email)
        {
            _db = db;
            _tokenService = tokenService;
            _audit = audit;
            _email = email;
        }

        // ---------------- Registration ----------------
        [HttpPost("register")]
        public async Task<IActionResult> Register([FromBody] RegisterDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.Email) || string.IsNullOrWhiteSpace(dto.Password))
                return BadRequest(new { message = "Email and password are required." });

            if (dto.Password.Length < 8)
                return BadRequest(new { message = "Password must be at least 8 characters." });

            var exists = await _db.Users.AnyAsync(u => u.Email == dto.Email);
            if (exists)
                return Conflict(new { message = "A user with this email already exists." });

            var passwordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password, workFactor: 11);

            var user = new User
            {
                FullName     = dto.FullName,
                NationalId   = "",   // not collected from user
                Email        = dto.Email,
                PasswordHash = passwordHash,
                RoleId       = 1,
                IsVerified   = true,
                HasVoted     = false
            };

            _db.Users.Add(user);
            await _db.SaveChangesAsync();

            await _audit.LogAsync(user.UserId, "USER_REGISTERED",
                $"New voter registered: {user.Email}", GetIp());

            return Ok(new { message = "Registration successful. You can now log in." });
        }

        // ---------------- Login ----------------
        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginDto dto)
        {
            var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == dto.Email);

            if (user == null || !BCrypt.Net.BCrypt.Verify(dto.Password, user.PasswordHash))
            {
                await _audit.LogAsync(user?.UserId, "LOGIN_FAILED",
                    $"Failed login attempt for {dto.Email}", GetIp());
                return Unauthorized(new { message = "Invalid email or password." });
            }

            var roleName = user.RoleId == 2 ? "Admin" : "Voter";
            var token    = _tokenService.GenerateToken(user, roleName);

            await _audit.LogAsync(user.UserId, "LOGIN_SUCCESS",
                $"User logged in: {user.Email}", GetIp());

            return Ok(new AuthResponseDto
            {
                Token    = token,
                FullName = user.FullName,
                Role     = roleName,
                HasVoted = user.HasVoted
            });
        }

        // ---------------- Change Password (voter OR admin) ----------------
        [HttpPost("change-password")]
        [Authorize]
        public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.NewPassword) || dto.NewPassword.Length < 8)
                return BadRequest(new { message = "New password must be at least 8 characters." });

            var email = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
            var user  = await _db.Users.FirstOrDefaultAsync(u => u.Email == email);

            if (user == null)
                return NotFound(new { message = "User account not found." });

            if (!BCrypt.Net.BCrypt.Verify(dto.OldPassword, user.PasswordHash))
                return Unauthorized(new { message = "Current password is incorrect." });

            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword, workFactor: 11);
            await _db.SaveChangesAsync();

            await _audit.LogAsync(user.UserId, "PASSWORD_CHANGED",
                $"Password changed for: {user.Email}", GetIp());

            return Ok(new { message = "Password updated successfully." });
        }
// ---------------- Delete Own Account ----------------
[HttpDelete("delete-account")]
[Authorize]
public async Task<IActionResult> DeleteAccount([FromBody] DeleteAccountDto dto)
{
    var email = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value;
    var user  = await _db.Users.FirstOrDefaultAsync(u => u.Email == email);

    if (user == null)
        return NotFound(new { message = "User account not found." });

    if (!BCrypt.Net.BCrypt.Verify(dto.Password, user.PasswordHash))
        return Unauthorized(new { message = "Password is incorrect." });

    // Prevent the last admin from deleting themselves and locking out the system
    if (user.RoleId == 2)
    {
        var adminCount = await _db.Users.CountAsync(u => u.RoleId == 2);
        if (adminCount <= 1)
            return BadRequest(new { message = "Cannot delete the only remaining admin account." });
    }

    await _audit.LogAsync(user.UserId, "ACCOUNT_DELETED",
        $"User self-deleted account: {user.Email}", GetIp());

    // Remove related votes first to satisfy FK constraints
    var votes = await _db.Votes.Where(v => v.UserId == user.UserId).ToListAsync();
    _db.Votes.RemoveRange(votes);

    _db.Users.Remove(user);
    await _db.SaveChangesAsync();

    return Ok(new { message = "Your account has been permanently deleted." });
}
        // ================================================================
        // FORGOT PASSWORD — Step 1: Send OTP
        // ================================================================
        [HttpPost("forgot-password/send-otp")]
        public async Task<IActionResult> SendOtp([FromBody] ForgotPasswordDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.Email))
                return BadRequest(new { message = "Email is required." });

            var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == dto.Email);

            if (user == null)
                return Ok(new { message = "If this email is registered, a verification code has been sent." });

            // Invalidate existing unused OTPs
            var oldTokens = await _db.PasswordResetTokens
                .Where(t => t.Email == dto.Email && !t.IsUsed)
                .ToListAsync();
            foreach (var t in oldTokens) t.IsUsed = true;

            var otp = Random.Shared.Next(100000, 999999).ToString();

            _db.PasswordResetTokens.Add(new PasswordResetToken
            {
                Email     = dto.Email,
                OtpCode   = otp,
                ExpiresAt = DateTime.UtcNow.AddMinutes(10),
                IsUsed    = false
            });
            await _db.SaveChangesAsync();

            try
            {
                await _email.SendOtpEmailAsync(dto.Email, otp, user.FullName);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Email error: {ex.Message}");
                Console.WriteLine($"Inner: {ex.InnerException?.Message}");
                return StatusCode(500, new { message = $"Failed to send email: {ex.Message}" });
            }

            await _audit.LogAsync(user.UserId, "OTP_SENT",
                $"Password reset OTP sent to: {dto.Email}", GetIp());

            return Ok(new { message = "A verification code has been sent to your email. Check your inbox and spam folder." });
        }

        // ================================================================
        // FORGOT PASSWORD — Step 2: Verify OTP
        // ================================================================
        [HttpPost("forgot-password/verify-otp")]
        public async Task<IActionResult> VerifyOtp([FromBody] VerifyOtpDto dto)
        {
            var token = await _db.PasswordResetTokens
                .Where(t => t.Email == dto.Email
                         && t.OtpCode == dto.OtpCode
                         && !t.IsUsed
                         && t.ExpiresAt > DateTime.UtcNow)
                .OrderByDescending(t => t.CreatedAt)
                .FirstOrDefaultAsync();

            if (token == null)
                return BadRequest(new { message = "Invalid or expired verification code." });

            return Ok(new { message = "Code verified. You may now set a new password." });
        }

        // ================================================================
        // FORGOT PASSWORD — Step 3: Reset Password
        // ================================================================
        [HttpPost("forgot-password/reset-password")]
        public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.NewPassword) || dto.NewPassword.Length < 8)
                return BadRequest(new { message = "Password must be at least 8 characters." });

            var token = await _db.PasswordResetTokens
                .Where(t => t.Email == dto.Email
                         && t.OtpCode == dto.OtpCode
                         && !t.IsUsed
                         && t.ExpiresAt > DateTime.UtcNow)
                .OrderByDescending(t => t.CreatedAt)
                .FirstOrDefaultAsync();

            if (token == null)
                return BadRequest(new { message = "Invalid or expired verification code. Please restart the process." });

            var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == dto.Email);
            if (user == null)
                return NotFound(new { message = "User not found." });

            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword, workFactor: 11);
            token.IsUsed      = true;

            await _db.SaveChangesAsync();

            await _audit.LogAsync(user.UserId, "PASSWORD_RESET",
                $"Password reset via OTP for: {dto.Email}", GetIp());

            return Ok(new { message = "Password reset successfully. You can now log in." });
        }

        private string GetIp() => HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
    }
}