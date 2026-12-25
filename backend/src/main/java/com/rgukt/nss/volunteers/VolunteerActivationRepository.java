
package com.rgukt.nss.volunteers;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface VolunteerActivationRepository
        extends JpaRepository<VolunteerActivation, Long> {

    Optional<VolunteerActivation> findByTokenHash(String tokenHash);

    @Modifying
    @Query("DELETE FROM VolunteerActivation a WHERE a.volunteer.id = :volunteerId")
    void deleteByVolunteerId(@Param("volunteerId") Long volunteerId);
}
