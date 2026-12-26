package com.rgukt.nss.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class EmailService {

    private static final Logger logger =
            LoggerFactory.getLogger(EmailService.class);

    private final JavaMailSender mailSender;

    @Value("${spring.mail.username:}")
    private String senderEmail;

    @Value("${app.frontend-url:http://localhost:5173}")
    private String frontendUrl;

    public EmailService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    public boolean sendActivationEmail(
            String email, String name, String token) {

        String link = frontendUrl + "/activate?token=" + token;

        SimpleMailMessage message = new SimpleMailMessage();

        if (senderEmail != null && !senderEmail.isBlank()) {
            message.setFrom(senderEmail);
        }

        message.setTo(email);
        message.setSubject(
                "NSS RGUKT Basar - Volunteer Account Activation");

        message.setText(
                "Dear " + name + ",\n\n" +
                "Your NSS volunteer registration has been approved.\n\n" +
                "Activate your account using this link:\n\n" +
                link + "\n\n" +
                "This link expires in 24 hours and can only be used once.\n\n" +
                "Regards,\nNSS Coordinator\nRGUKT Basar"
        );

        try {
            mailSender.send(message);
            return true;
        } catch (MailException e) {
            logger.error("Activation email failed: {}", e.getMessage());
            return false;
        }
    }

    public void sendPasswordResetEmail(
            String email, String name, String token) {

        String link = frontendUrl + "/reset-password?token=" + token;

        SimpleMailMessage message = new SimpleMailMessage();

        if (senderEmail != null && !senderEmail.isBlank()) {
            message.setFrom(senderEmail);
        }

        message.setTo(email);
        message.setSubject("NSS RGUKT Basar - Password Reset");

        message.setText(
                "Dear " + name + ",\n\n" +
                "Reset your password using this link:\n\n" +
                link + "\n\n" +
                "This link expires in 30 minutes.\n\n" +
                "Regards,\nNSS Coordinator\nRGUKT Basar"
        );

        mailSender.send(message);
    }
}
