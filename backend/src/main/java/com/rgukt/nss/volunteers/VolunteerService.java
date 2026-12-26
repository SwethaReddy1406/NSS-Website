package com.rgukt.nss.volunteers;

import com.rgukt.nss.auth.User;
import com.rgukt.nss.auth.UserRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class VolunteerService {

    private final VolunteerRepository volunteerRepository;
    private final UserRepository userRepository;

    public VolunteerService(
            VolunteerRepository volunteerRepository,
            UserRepository userRepository) {
        this.volunteerRepository = volunteerRepository;
        this.userRepository = userRepository;
    }

    public Volunteer getVolunteerByEmail(String email) {
        Volunteer volunteer = volunteerRepository.findByEmail(email)
                .orElseThrow(() ->
                        new RuntimeException("Volunteer profile not found"));

        if (volunteer.isArchived()) {
            throw new RuntimeException("This volunteer profile is archived");
        }

        return volunteer;
    }

    public List<Volunteer> getAllVolunteers() {
        return volunteerRepository.findByArchivedFalse();
    }

    public List<Volunteer> getArchivedVolunteers() {
        return volunteerRepository.findByArchivedTrue();
    }

    public Volunteer getVolunteerById(Long id) {
        Volunteer volunteer = findVolunteer(id);

        if (volunteer.isArchived()) {
            throw new RuntimeException("Volunteer is archived");
        }

        return volunteer;
    }

    private Volunteer findVolunteer(Long id) {
        return volunteerRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Volunteer not found"));
    }

    public Volunteer createVolunteer(Volunteer volunteer) {

        if (volunteerRepository.existsByStudentId(volunteer.getStudentId())) {
            throw new RuntimeException("Student ID already registered");
        }

        if (volunteerRepository.existsByEmail(volunteer.getEmail())) {
            throw new RuntimeException("Email already registered");
        }

        volunteer.setStatus("PENDING");
        volunteer.setArchived(false);
        volunteer.setArchivedAt(null);

        return volunteerRepository.save(volunteer);
    }

    public Volunteer updateVolunteer(Long id, Volunteer updatedVolunteer) {
        Volunteer existing = getVolunteerById(id);

        existing.setFullName(updatedVolunteer.getFullName());
        existing.setEmail(updatedVolunteer.getEmail());
        existing.setPhone(updatedVolunteer.getPhone());
        existing.setDepartment(updatedVolunteer.getDepartment());
        existing.setAcademicYear(updatedVolunteer.getAcademicYear());
        existing.setUnitName(updatedVolunteer.getUnitName());

        return volunteerRepository.save(existing);
    }

    public Volunteer updateStatus(Long id, String status) {
        Volunteer volunteer = getVolunteerById(id);
        volunteer.setStatus(status);
        return volunteerRepository.save(volunteer);
    }

    @Transactional
    public Volunteer archiveVolunteer(Long id) {
        Volunteer volunteer = getVolunteerById(id);

        volunteer.setArchived(true);
        volunteer.setArchivedAt(LocalDateTime.now());

        userRepository.findByEmail(volunteer.getEmail())
                .filter(user -> user.getRole().name().equals("VOLUNTEER"))
                .ifPresent(user -> {
                    user.setEnabled(false);
                    userRepository.save(user);
                });

        return volunteerRepository.save(volunteer);
    }

    @Transactional
    public Volunteer restoreVolunteer(Long id) {
        Volunteer volunteer = findVolunteer(id);

        if (!volunteer.isArchived()) {
            throw new RuntimeException("Volunteer is not archived");
        }

        volunteer.setArchived(false);
        volunteer.setArchivedAt(null);

        userRepository.findByEmail(volunteer.getEmail())
                .filter(user -> user.getRole().name().equals("VOLUNTEER"))
                .ifPresent(user -> {
                    user.setEnabled(true);
                    userRepository.save(user);
                });

        return volunteerRepository.save(volunteer);
    }
}
