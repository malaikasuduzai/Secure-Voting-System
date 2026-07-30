namespace SecureVoting.Models.Dtos
{
    // ---------- Auth ----------
    public class RegisterDto
    {
        public string FullName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
    }

    // ---------- Change Password ----------
    public class ChangePasswordDto
    {
        public string OldPassword { get; set; } = string.Empty;
        public string NewPassword { get; set; } = string.Empty;
    }

    public class DeleteAccountDto
    {
        public string Password { get; set; } = string.Empty;
    }
  public class LoginDto
    {
        public string Email { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
    }

    public class AuthResponseDto
    {
        public string Token { get; set; } = string.Empty;
        public string FullName { get; set; } = string.Empty;
        public string Role { get; set; } = string.Empty;
        public bool HasVoted { get; set; }
    }

    // ---------- Elections ----------
    public class CreateElectionDto
    {
        public string Title { get; set; } = string.Empty;
        public string? Description { get; set; }
        public DateTime StartDate { get; set; }
        public DateTime EndDate { get; set; }
        public List<CreateCandidateDto> Candidates { get; set; } = new();
    }

    public class CreateCandidateDto
    {
        public string CandidateName { get; set; } = string.Empty;
        public string? Party { get; set; }
        public string? Bio { get; set; }
    }

    public class ElectionDto
    {
        public int ElectionId { get; set; }
        public string Title { get; set; } = string.Empty;
        public string? Description { get; set; }
        public DateTime StartDate { get; set; }
        public DateTime EndDate { get; set; }
        public string Status { get; set; } = string.Empty;
        public List<CandidateDto> Candidates { get; set; } = new();
    }

    public class CandidateDto
    {
        public int CandidateId { get; set; }
        public string CandidateName { get; set; } = string.Empty;
        public string? Party { get; set; }
        public string? Bio { get; set; }
    }

    // ---------- Voting ----------
    public class CastVoteDto
    {
        public int ElectionId { get; set; }
        public int CandidateId { get; set; }
    }

    // ---------- Results ----------
    public class ResultDto
    {
        public int CandidateId { get; set; }
        public string CandidateName { get; set; } = string.Empty;
        public string? Party { get; set; }
        public int VoteCount { get; set; }
    }


    // ---------- Forgot Password (OTP Flow) ----------
    public class ForgotPasswordDto
    {
        public string Email { get; set; } = string.Empty;
    }

    public class VerifyOtpDto
    {
        public string Email { get; set; } = string.Empty;
        public string OtpCode { get; set; } = string.Empty;
    }

    public class ResetPasswordDto
    {
        public string Email { get; set; } = string.Empty;
        public string OtpCode { get; set; } = string.Empty;
        public string NewPassword { get; set; } = string.Empty;
    }

    // ---------- Audit ----------
    public class AuditLogDto
    {
        public int LogId { get; set; }
        public string? UserEmail { get; set; }
        public string Action { get; set; } = string.Empty;
        public string? Details { get; set; }
        public string? IpAddress { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}