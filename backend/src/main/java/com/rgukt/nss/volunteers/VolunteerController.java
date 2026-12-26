package com.rgukt.nss.volunteers;

import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.Authentication;
import org.springframework.http.ResponseEntity;

import java.util.Map;
import java.util.LinkedHashMap;
import java.util.List;

@RestController
@RequestMapping("/api/volunteers")
@CrossOrigin(origins = "http://localhost:5173")
public class VolunteerController {

    private final VolunteerService volunteerService;
    private final VolunteerActivationService volunteerActivationService;

    public VolunteerController(
            VolunteerService volunteerService,
            VolunteerActivationService volunteerActivationService) {
        this.volunteerService = volunteerService;
        this.volunteerActivationService = volunteerActivationService;
    }

    @GetMapping("/my-profile")
    public ResponseEntity<?> getMyProfile(Authentication authentication) {
        if (authentication == null) {
            return ResponseEntity.status(401)
                    .body(Map.of("message", "Not authenticated"));
        }

        try {
            Volunteer v = volunteerService.getVolunteerByEmail(authentication.getName());

            Map<String, Object> profile = new LinkedHashMap<>();
            profile.put("fullName", v.getFullName());
            profile.put("studentId", v.getStudentId());
            profile.put("email", v.getEmail());
            profile.put("phone", v.getPhone());
            profile.put("department", v.getDepartment());
            profile.put("academicYear", v.getAcademicYear());
            profile.put("unitName", v.getUnitName());
            profile.put("status", v.getStatus());
            profile.put("createdAt", v.getCreatedAt());

            return ResponseEntity.ok(profile);
        } catch (RuntimeException e) {
            return ResponseEntity.status(404)
                    .body(Map.of("message", e.getMessage()));
        }
    }

    @GetMapping("/archived")
    public List<Volunteer> getArchivedVolunteers() {
        return volunteerService.getArchivedVolunteers();
    }

    @GetMapping
    public List<Volunteer> getAllVolunteers() {
        return volunteerService.getAllVolunteers();
    }

    @GetMapping("/{id}")
    public Volunteer getVolunteerById(@PathVariable Long id) {
        return volunteerService.getVolunteerById(id);
    }

    @PostMapping
    public Volunteer createVolunteer(@RequestBody Volunteer volunteer) {
        return volunteerService.createVolunteer(volunteer);
    }

    @PutMapping("/{id}")
    public Volunteer updateVolunteer(
            @PathVariable Long id,
            @RequestBody Volunteer volunteer) {
        return volunteerService.updateVolunteer(id, volunteer);
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<?> updateStatus(
            @PathVariable Long id,
            @RequestParam String status) {

        try {
            if (!"ACTIVE".equalsIgnoreCase(status)
                    && !"REJECTED".equalsIgnoreCase(status)
                    && !"PENDING".equalsIgnoreCase(status)) {
                return ResponseEntity.badRequest().body(Map.of(
                        "success", false,
                        "message", "Invalid volunteer status"));
            }

            Volunteer volunteer =
                    volunteerService.updateStatus(id, status.toUpperCase());

            if ("ACTIVE".equalsIgnoreCase(status)) {
                try {
                    volunteerActivationService.generateActivationToken(id);

                    return ResponseEntity.ok(Map.of(
                            "success", true,
                            "emailSent", true,
                            "message", "Volunteer approved. Activation email sent successfully."));
                } catch (Exception emailException) {
                    return ResponseEntity.ok(Map.of(
                            "success", true,
                            "emailSent", false,
                            "message", "Volunteer approved, but activation email could not be sent. Use the activation link option to retry."));
                }
            }

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Volunteer status updated successfully",
                    "volunteer", volunteer));

        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of(
                    "success", false,
                    "message", e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> archiveVolunteer(@PathVariable Long id) {
        try {
            volunteerService.archiveVolunteer(id);

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Volunteer archived successfully. All records have been preserved."));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of(
                    "success", false,
                    "message", e.getMessage()));
        }
    }

    @PostMapping("/{id}/restore")
    public ResponseEntity<?> restoreVolunteer(@PathVariable Long id) {
        try {
            volunteerService.restoreVolunteer(id);

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Volunteer restored successfully."));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of(
                    "success", false,
                    "message", e.getMessage()));
        }
    }
}
