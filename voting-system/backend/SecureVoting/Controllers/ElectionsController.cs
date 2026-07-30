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
    [Route("api/elections")]
    public class ElectionsController : ControllerBase
    {
        private readonly AppDbContext _db;
        private readonly AuditService _audit;

        public ElectionsController(AppDbContext db, AuditService audit)
        {
            _db = db;
            _audit = audit;
        }

        // ---------------- Public: list elections ----------------
      [HttpGet]
[Authorize]
public async Task<IActionResult> GetElections()
{
    // Use local server time
    var now = DateTime.Now;

    var elections = await _db.Elections
        .Include(e => e.Candidates)
        .ToListAsync();

    foreach (var election in elections)
    {
        string newStatus;

        if (now < election.StartDate)
        {
            newStatus = "Upcoming";
        }
        else if (now >= election.StartDate && now <= election.EndDate)
        {
            newStatus = "Active";
        }
        else
        {
            newStatus = "Closed";
        }

        if (election.Status != newStatus)
        {
            election.Status = newStatus;
        }
    }

    await _db.SaveChangesAsync();

    var result = elections.Select(e => new ElectionDto
    {
        ElectionId = e.ElectionId,
        Title = e.Title,
        Description = e.Description,
        StartDate = e.StartDate,
        EndDate = e.EndDate,
        Status = e.Status,
        Candidates = e.Candidates.Select(c => new CandidateDto
        {
            CandidateId = c.CandidateId,
            CandidateName = c.CandidateName,
            Party = c.Party,
            Bio = c.Bio
        }).ToList()
    });

    return Ok(result);
}
        // ---------------- Admin: create election ----------------
        [HttpPost]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> CreateElection([FromBody] CreateElectionDto dto)
        {
            if (dto.Candidates == null || dto.Candidates.Count < 2)
                return BadRequest(new { message = "An election needs at least 2 candidates." });

            var adminId = GetUserId();

            var election = new Election
            {
                Title = dto.Title,
                Description = dto.Description,
                StartDate = dto.StartDate,
                EndDate = dto.EndDate,
                Status = "Upcoming",
                CreatedBy = adminId
            };

            foreach (var c in dto.Candidates)
            {
                election.Candidates.Add(new Candidate
                {
                    CandidateName = c.CandidateName,
                    Party = c.Party,
                    Bio = c.Bio
                });
            }

            _db.Elections.Add(election);
            await _db.SaveChangesAsync();

            await _audit.LogAsync(adminId, "ELECTION_CREATED", $"Election '{election.Title}' created with {election.Candidates.Count} candidates", GetIp());

            return Ok(new { message = "Election created.", electionId = election.ElectionId });
        }

        // ---------------- Admin: delete election ----------------
        [HttpDelete("{id}")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> DeleteElection(int id)
        {
            var election = await _db.Elections.FindAsync(id);
            if (election == null) return NotFound();

            _db.Elections.Remove(election);
            await _db.SaveChangesAsync();

            await _audit.LogAsync(GetUserId(), "ELECTION_DELETED", $"Election '{election.Title}' (ID {id}) deleted", GetIp());

            return Ok(new { message = "Election deleted." });
        }

        private int GetUserId() => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub")!);
        private string GetIp() => HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
    }
}
