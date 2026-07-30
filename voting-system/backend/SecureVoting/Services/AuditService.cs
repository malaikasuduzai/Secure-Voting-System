using SecureVoting.Data;
using SecureVoting.Models;

namespace SecureVoting.Services
{
    /// <summary>
    /// Records every significant system action to the audit_logs table.
    /// Supports forensic investigation and non-repudiation (Integrity).
    /// </summary>
    public class AuditService
    {
        private readonly AppDbContext _db;

        public AuditService(AppDbContext db)
        {
            _db = db;
        }

        public async Task LogAsync(int? userId, string action, string? details = null, string? ipAddress = null)
        {
            var log = new AuditLog
            {
                UserId    = userId,
                Action    = action,
                Details   = details,
                IpAddress = ipAddress,
                CreatedAt = DateTime.UtcNow
            };

            _db.AuditLogs.Add(log);
            await _db.SaveChangesAsync();
        }
    }
}