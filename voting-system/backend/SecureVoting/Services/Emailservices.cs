using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Configuration;

namespace SecureVoting.Services
{
    public class EmailService
    {
        private readonly IConfiguration _config;

        public EmailService(IConfiguration config)
        {
            _config = config;
        }

        public async Task SendAsync(string toEmail, string subject, string body)
        {
            var host        = _config["Email:SmtpHost"]!;
            var port        = int.Parse(_config["Email:SmtpPort"]!);
            var fromAddress = _config["Email:FromAddress"]!;
            var appPassword = _config["Email:AppPassword"]!;
            var fromName    = _config["Email:FromName"] ?? "SecureVote System";

            using var client = new SmtpClient(host, port)
            {
                UseDefaultCredentials = false,
                Credentials           = new NetworkCredential(fromAddress, appPassword),
                EnableSsl             = true,
                DeliveryMethod        = SmtpDeliveryMethod.Network
            };

            var mail = new MailMessage
            {
                From       = new MailAddress(fromAddress, fromName),
                Subject    = subject,
                Body       = body,
                IsBodyHtml = true
            };
            mail.To.Add(toEmail);

            await client.SendMailAsync(mail);
        }

        // 3-argument version — called from AuthController
        public async Task SendOtpEmailAsync(string toEmail, string otp, string fullName)
        {
            var subject = "Your SecureVote Verification Code";
            var body = $@"
                <div style='font-family:Arial,sans-serif;max-width:480px;margin:auto;'>
                    <h2 style='color:#1a237e;'>SecureVote System</h2>
                    <p>Hi <strong>{fullName}</strong>,</p>
                    <p>Your one-time verification code is:</p>
                    <div style='font-size:36px;font-weight:bold;letter-spacing:8px;
                                color:#1a237e;padding:20px;background:#f0f4ff;
                                border-radius:8px;text-align:center;'>
                        {otp}
                    </div>
                    <p style='color:#666;font-size:13px;margin-top:16px;'>
                        This code expires in <strong>10 minutes</strong>.<br/>
                        If you did not request this, please ignore this email.
                    </p>
                </div>";

            await SendAsync(toEmail, subject, body);
        }

        // 2-argument version — kept for compatibility
        public async Task SendOtpEmailAsync(string toEmail, string otp)
            => await SendOtpEmailAsync(toEmail, otp, "User");

        // Alias
        public async Task SendOtpAsync(string toEmail, string otp)
            => await SendOtpEmailAsync(toEmail, otp, "User");
    }
}