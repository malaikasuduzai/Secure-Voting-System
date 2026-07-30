using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using SecureVoting.Data;
using SecureVoting.Models.Dtos;

namespace SecureVoting.Controllers
{
    [ApiController]
    [Route("api/admin")]
    [Authorize(Roles = "Admin")]
    public class AdminController : ControllerBase
    {
        private readonly AppDbContext _db;

        public AdminController(AppDbContext db)
        {
            _db = db;
        }

        // ---------------- Audit Logs (forensics) ----------------
        [HttpGet("audit-logs")]
        public async Task<IActionResult> GetAuditLogs()
        {
            var logs = await _db.AuditLogs
                .OrderByDescending(l => l.CreatedAt)
                .Take(200)
                .Select(l => new AuditLogDto
                {
                    LogId = l.LogId,
                    UserEmail = _db.Users
                        .Where(u => u.UserId == l.UserId)
                        .Select(u => u.Email)
                        .FirstOrDefault(),
                    Action = l.Action,
                    Details = l.Details,
                    IpAddress = l.IpAddress,
                    CreatedAt = l.CreatedAt
                })
                .ToListAsync();

            return Ok(logs);
        }

        // ---------------- Voter list ----------------
        [HttpGet("voters")]
        public async Task<IActionResult> GetVoters()
        {
            var voters = await _db.Users
                .Where(u => u.RoleId == 1)
                .Select(u => new
                {
                    u.UserId,
                    u.FullName,
                    u.Email,
                    u.NationalId,
                    u.IsVerified,
                    u.HasVoted,
                    u.CreatedAt
                })
                .ToListAsync();

            return Ok(voters);
        }

        // ---------------- Dashboard summary ----------------
        [HttpGet("summary")]
        public async Task<IActionResult> GetSummary()
        {
            var totalVoters = await _db.Users.CountAsync(u => u.RoleId == 1);
            var votedCount = await _db.Users.CountAsync(u => u.RoleId == 1 && u.HasVoted);
            var totalElections = await _db.Elections.CountAsync();
            var activeElections = await _db.Elections.CountAsync(e => e.Status == "Active");

            return Ok(new
            {
                totalVoters,
                votedCount,
                turnoutPercent = totalVoters == 0 ? 0 : Math.Round((double)votedCount / totalVoters * 100, 2),
                totalElections,
                activeElections
            });
        }

    }
}