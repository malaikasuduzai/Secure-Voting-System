using System.Security.Claims;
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
    [Route("api/votes")]
    [Authorize]
    public class VotesController : ControllerBase
    {
        private readonly AppDbContext _db;
        private readonly EncryptionService _encryption;
        private readonly AuditService _audit;

        public VotesController(AppDbContext db, EncryptionService encryption, AuditService audit)
        {
            _db = db;
            _encryption = encryption;
            _audit = audit;
        }

        // ---------------- Cast a vote ----------------
        [HttpPost]
        public async Task<IActionResult> CastVote([FromBody] CastVoteDto dto)
        {
            var userId = GetUserId();
            var user = await _db.Users.FindAsync(userId);
            if (user == null) return Unauthorized();

            // ----- Voter Authentication / verification check -----
            if (!user.IsVerified)
                return Forbid();

            var election = await _db.Elections.Include(e => e.Candidates)
                .FirstOrDefaultAsync(e => e.ElectionId == dto.ElectionId);
            if (election == null) return NotFound(new { message = "Election not found." });

            var now = DateTime.UtcNow;
            if (now < election.StartDate || now > election.EndDate)
                return BadRequest(new { message = "This election is not currently active." });

            if (!election.Candidates.Any(c => c.CandidateId == dto.CandidateId))
                return BadRequest(new { message = "Invalid candidate for this election." });

            // ----- One Person, One Vote enforcement -----
            var alreadyVoted = await _db.Votes.AnyAsync(v => v.ElectionId == dto.ElectionId && v.UserId == userId);
            if (alreadyVoted || user.HasVoted)
            {
                await _audit.LogAsync(userId, "DUPLICATE_VOTE_ATTEMPT",
                    $"User attempted to vote again in election {dto.ElectionId}", GetIp());
                return Conflict(new { message = "You have already voted in this election." });
            }

            // ----- Encryption for vote confidentiality -----
            var encryptedChoice = _encryption.Encrypt(dto.CandidateId.ToString());

            // ----- Hashing for vote integrity (forensic verification) -----
            var voteHash = _encryption.ComputeHash($"{dto.ElectionId}-{dto.CandidateId}-{userId}-{now:O}");

            var vote = new Vote
            {
                ElectionId = dto.ElectionId,
                UserId = userId,
                EncryptedChoice = encryptedChoice,
                VoteHash = voteHash,
                CastAt = now
            };

            _db.Votes.Add(vote);
            user.HasVoted = true;

            await _db.SaveChangesAsync();

            await _audit.LogAsync(userId, "VOTE_CAST", $"Vote cast in election {dto.ElectionId}", GetIp());

            return Ok(new { message = "Your vote has been securely recorded." });
        }

        // ---------------- Voter status ----------------
        [HttpGet("status/{electionId}")]
        public async Task<IActionResult> GetVoteStatus(int electionId)
        {
            var userId = GetUserId();
            var voted = await _db.Votes.AnyAsync(v => v.ElectionId == electionId && v.UserId == userId);
            return Ok(new { hasVoted = voted });
        }

        // ---------------- Results (live tally) ----------------
        [HttpGet("results/{electionId}")]
        public async Task<IActionResult> GetResults(int electionId)
        {
            var election = await _db.Elections.Include(e => e.Candidates)
                .FirstOrDefaultAsync(e => e.ElectionId == electionId);
            if (election == null) return NotFound();

            var votes = await _db.Votes.Where(v => v.ElectionId == electionId).ToListAsync();

            // Decrypt each vote choice only for tallying (server-side, authorized context)
            var tally = election.Candidates.ToDictionary(c => c.CandidateId, c => 0);
            foreach (var v in votes)
            {
                if (int.TryParse(_encryption.Decrypt(v.EncryptedChoice), out var candidateId))
                {
                    if (tally.ContainsKey(candidateId)) tally[candidateId]++;
                }
            }

            var results = election.Candidates.Select(c => new ResultDto
            {
                CandidateId = c.CandidateId,
                CandidateName = c.CandidateName,
                Party = c.Party,
                VoteCount = tally[c.CandidateId]
            }).OrderByDescending(r => r.VoteCount).ToList();

            return Ok(new
            {
                electionId = election.ElectionId,
                title = election.Title,
                status = election.Status,
                totalVotes = votes.Count,
                results
            });
        }

        private int GetUserId() => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        private string GetIp() => HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
    }
}
