using Microsoft.EntityFrameworkCore;
using SecureVoting.Models;

namespace SecureVoting.Data
{
    public class AppDbContext : DbContext
    {
        public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

        public DbSet<User> Users => Set<User>();
        public DbSet<Election> Elections => Set<Election>();
        public DbSet<Candidate> Candidates => Set<Candidate>();
        public DbSet<Vote> Votes => Set<Vote>();
        public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
        public DbSet<PasswordResetToken> PasswordResetTokens => Set<PasswordResetToken>();

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<User>(e =>
            {
                e.ToTable("users");
                e.HasKey(u => u.UserId);
                e.Property(u => u.UserId).HasColumnName("user_id");
                e.Property(u => u.FullName).HasColumnName("full_name");
                e.Property(u => u.NationalId).HasColumnName("national_id");
                e.Property(u => u.Email).HasColumnName("email");
                e.Property(u => u.PasswordHash).HasColumnName("password_hash");
                e.Property(u => u.RoleId).HasColumnName("role_id");
                e.Property(u => u.IsVerified).HasColumnName("is_verified");
                e.Property(u => u.HasVoted).HasColumnName("has_voted");
                e.Property(u => u.CreatedAt).HasColumnName("created_at");
                e.HasIndex(u => u.Email).IsUnique();
                e.HasIndex(u => u.NationalId).IsUnique();
            });

            modelBuilder.Entity<Election>(e =>
            {
                e.ToTable("elections");
                e.HasKey(x => x.ElectionId);
                e.Property(x => x.ElectionId).HasColumnName("election_id");
                e.Property(x => x.Title).HasColumnName("title");
                e.Property(x => x.Description).HasColumnName("description");
                e.Property(x => x.StartDate).HasColumnName("start_date");
                e.Property(x => x.EndDate).HasColumnName("end_date");
                e.Property(x => x.Status).HasColumnName("status");
                e.Property(x => x.CreatedBy).HasColumnName("created_by");
                e.HasMany(x => x.Candidates).WithOne().HasForeignKey(c => c.ElectionId);
            });

            modelBuilder.Entity<Candidate>(e =>
            {
                e.ToTable("candidates");
                e.HasKey(x => x.CandidateId);
                e.Property(x => x.CandidateId).HasColumnName("candidate_id");
                e.Property(x => x.ElectionId).HasColumnName("election_id");
                e.Property(x => x.CandidateName).HasColumnName("candidate_name");
                e.Property(x => x.Party).HasColumnName("party");
                e.Property(x => x.Bio).HasColumnName("bio");
            });

            modelBuilder.Entity<Vote>(e =>
            {
                e.ToTable("votes");
                e.HasKey(x => x.VoteId);
                e.Property(x => x.VoteId).HasColumnName("vote_id");
                e.Property(x => x.ElectionId).HasColumnName("election_id");
                e.Property(x => x.UserId).HasColumnName("user_id");
                e.Property(x => x.EncryptedChoice).HasColumnName("encrypted_choice");
                e.Property(x => x.VoteHash).HasColumnName("vote_hash");
                e.Property(x => x.CastAt).HasColumnName("cast_at");
                e.HasIndex(x => new { x.ElectionId, x.UserId }).IsUnique();
            });

            modelBuilder.Entity<AuditLog>(e =>
            {
                e.ToTable("audit_logs");
                e.HasKey(x => x.LogId);
                e.Property(x => x.LogId).HasColumnName("log_id");
                e.Property(x => x.UserId).HasColumnName("user_id");
                e.Property(x => x.Action).HasColumnName("action");
                e.Property(x => x.Details).HasColumnName("details");
                e.Property(x => x.IpAddress).HasColumnName("ip_address");
                e.Property(x => x.CreatedAt).HasColumnName("created_at");
            });

            modelBuilder.Entity<PasswordResetToken>(e =>
            {
                e.ToTable("password_reset_tokens");
                e.HasKey(x => x.Id);
                e.Property(x => x.Id).HasColumnName("id");
                e.Property(x => x.Email).HasColumnName("email");
                e.Property(x => x.OtpCode).HasColumnName("otp_code");
                e.Property(x => x.ExpiresAt).HasColumnName("expires_at");
                e.Property(x => x.IsUsed).HasColumnName("is_used");
                e.Property(x => x.CreatedAt).HasColumnName("created_at");
            });
        }
    }
}