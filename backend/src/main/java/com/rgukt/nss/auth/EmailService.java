
package com.rgukt.nss.auth;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class EmailService {

    private final JavaMailSender mailSender;

    @Value("${spring.mail.username}")
    private String senderEmail;

    @Value("${app.frontend-url}")
    private String frontendUrl;

    public EmailService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    public void sendActivationEmail(
            String email,
            String name,
            String token) {

        String link = frontendUrl + "/activate?token=" + token;

        SimpleMailMessage message = new SimpleMailMessage();

        message.setFrom(senderEmail);
        message.setTo(email);
        message.setSubject(
                "NSS RGUKT Basar - Volunteer Account Activation");

        message.setText(
                "Dear " + name + ",\n\n" +
                "Your NSS volunteer registration has been approved.\n\n" +
                "Activate your account and create your password using this link:\n\n" +
                link + "\n\n" +
                "This activation link expires in 24 hours and can only be used once.\n\n" +
                "Regards,\n" +
                "NSS Coordinator\n" +
                "RGUKT Basar"
        );

        mailSender.send(message);
    }

    public void sendPasswordResetEmail(
            String email,
            String name,
            String token) {

        String link = frontendUrl + "/reset-password?token=" + token;

        SimpleMailMessage message = new SimpleMailMessage();

        message.setFrom(senderEmail);
        message.setTo(email);
        message.setSubject(
                "NSS RGUKT Basar - Password Reset");

        message.setText(
                "Dear " + name + ",\n\n" +
                "A password reset was requested for your NSS account.\n\n" +
                "Reset your password using this link:\n\n" +
                link + "\n\n" +
                "This link expires in 30 minutes and can only be used once.\n" +
                "If you did not request this, please ignore this email.\n\n" +
                "Regards,\n" +
                "NSS Coordinator\n" +
                "RGUKT Basar"
        );

        mailSender.send(message);
    }
}

