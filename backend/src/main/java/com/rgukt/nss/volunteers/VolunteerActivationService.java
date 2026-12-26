
package com.rgukt.nss.volunteers;

import com.rgukt.nss.auth.EmailService;
import com.rgukt.nss.auth.Role;
import com.rgukt.nss.auth.User;
import com.rgukt.nss.auth.UserRepository;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.HexFormat;

@Service
public class VolunteerActivationService {

    private final VolunteerRepository volunteerRepository;
    private final VolunteerActivationRepository activationRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;

    private final SecureRandom secureRandom = new SecureRandom();

    public VolunteerActivationService(
            VolunteerRepository volunteerRepository,
            VolunteerActivationRepository activationRepository,
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            EmailService emailService) {

        this.volunteerRepository = volunteerRepository;
        this.activationRepository = activationRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.emailService = emailService;
    }

    @Transactional
    public String generateActivationToken(Long volunteerId) {

        Volunteer volunteer = volunteerRepository.findById(volunteerId)
                .orElseThrow(() ->
                        new RuntimeException("Volunteer not found"));

        if (!"ACTIVE".equalsIgnoreCase(volunteer.getStatus())) {
            throw new RuntimeException(
                    "Only approved volunteers can activate accounts");
        }

        // Protect existing coordinator accounts.
        userRepository.findByEmail(volunteer.getEmail())
                .ifPresent(user -> {
                    if (user.getRole() != Role.VOLUNTEER) {
                        throw new RuntimeException(
                                "This email belongs to a non-volunteer account");
                    }
                });

        byte[] randomBytes = new byte[32];
        secureRandom.nextBytes(randomBytes);

        String rawToken = HexFormat.of().formatHex(randomBytes);

        VolunteerActivation activation = new VolunteerActivation();
        activation.setVolunteer(volunteer);
        activation.setTokenHash(hashToken(rawToken));
        activation.setExpiresAt(LocalDateTime.now().plusHours(24));

        activationRepository.save(activation);

        emailService.sendActivationEmail(
                volunteer.getEmail(),
                volunteer.getFullName(),
                rawToken
        );

        return rawToken;
    }

    @Transactional
    public void activateVolunteer(String rawToken, String password) {

        if (rawToken == null || rawToken.isBlank()) {
            throw new RuntimeException("Activation token is required");
        }

        if (password == null || password.length() < 8) {
            throw new RuntimeException(
                    "Password must contain at least 8 characters");
        }

        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new RuntimeException(
                    "Password must not exceed 72 UTF-8 bytes");
        }

        VolunteerActivation activation =
                activationRepository.findByTokenHash(hashToken(rawToken))
                        .orElseThrow(() ->
                                new RuntimeException("Invalid activation link"));

        if (activation.getUsedAt() != null) {
            throw new RuntimeException(
                    "This activation link has already been used");
        }

        if (activation.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new RuntimeException(
                    "This activation link has expired");
        }

        Volunteer volunteer = activation.getVolunteer();

        if (!"ACTIVE".equalsIgnoreCase(volunteer.getStatus())) {
            throw new RuntimeException(
                    "Your volunteer registration is not approved");
        }

        User user = userRepository.findByEmail(volunteer.getEmail())
                .orElseGet(User::new);

        // Never overwrite a coordinator or another account type.
        if (user.getId() != null && user.getRole() != Role.VOLUNTEER) {
            throw new RuntimeException(
                    "This email belongs to a non-volunteer account");
        }

        // Create a new account or update the existing volunteer account.
        user.setFullName(volunteer.getFullName());
        user.setEmail(volunteer.getEmail());
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setRole(Role.VOLUNTEER);
        user.setEnabled(true);

        userRepository.save(user);

        activation.setUsedAt(LocalDateTime.now());
        activationRepository.save(activation);
    }

    private String hashToken(String token) {

        try {
            MessageDigest digest =
                    MessageDigest.getInstance("SHA-256");

            byte[] hash = digest.digest(
                    token.getBytes(StandardCharsets.UTF_8));

            return HexFormat.of().formatHex(hash);

        } catch (Exception e) {
            throw new RuntimeException(
                    "Could not process activation token");
        }
    }
}

