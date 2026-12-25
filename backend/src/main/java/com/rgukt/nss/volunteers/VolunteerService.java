
package com.rgukt.nss.volunteers;

import com.rgukt.nss.attendance.AttendanceRepository;
import com.rgukt.nss.auth.User;
import com.rgukt.nss.auth.UserRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class VolunteerService {

    private final VolunteerRepository volunteerRepository;
    private final AttendanceRepository attendanceRepository;
    private final VolunteerActivationRepository activationRepository;
    private final UserRepository userRepository;

    public VolunteerService(
            VolunteerRepository volunteerRepository,
            AttendanceRepository attendanceRepository,
            VolunteerActivationRepository activationRepository,
            UserRepository userRepository) {

        this.volunteerRepository = volunteerRepository;
        this.attendanceRepository = attendanceRepository;
        this.activationRepository = activationRepository;
        this.userRepository = userRepository;
    }

    public Volunteer getVolunteerByEmail(String email) {
        return volunteerRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Volunteer profile not found"));
    }

    public List<Volunteer> getAllVolunteers() {
        return volunteerRepository.findAll();
    }

    public Volunteer getVolunteerById(Long id) {
        return volunteerRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Volunteer not found"));
    }

    public Volunteer createVolunteer(Volunteer volunteer) {

        if (volunteerRepository.existsByStudentId(volunteer.getStudentId())) {
            throw new RuntimeException("Student ID already registered");
        }

        if (volunteerRepository.existsByEmail(volunteer.getEmail())) {
            throw new RuntimeException("Email already registered");
        }

        volunteer.setStatus("PENDING");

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
    public void deleteVolunteer(Long id) {

        Volunteer volunteer = getVolunteerById(id);

        // Delete activation records.
        activationRepository.deleteByVolunteerId(id);

        // Delete attendance records.
        attendanceRepository.deleteByVolunteerId(id);

        // Delete the associated login account, if present.
        userRepository.findByEmail(volunteer.getEmail())
                .filter(user -> user.getRole().name().equals("VOLUNTEER"))
                .ifPresent(userRepository::delete);

        // Finally delete the volunteer profile.
        volunteerRepository.delete(volunteer);
    }
}

