package com.apexcoach.api;

import com.apexcoach.api.repository.UserRepository;
import com.apexcoach.api.service.AuthenticatedUserService;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import java.nio.file.*;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

// Characterize the audited revision with PostgreSQL 17 and the local V4 fixture user.
// Never use a production database. The transaction rolls back after each test.
@SpringBootTest
@AutoConfigureMockMvc(addFilters = false)
@Transactional
class WorkoutContractProbeTest {
    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @MockitoBean AuthenticatedUserService identity;
    private static final String URL = "/api/v1/workouts";
    @BeforeEach void localUser() {
        when(identity.getCurrentUser()).thenReturn(users.findBySupabaseId("dev-local").orElseThrow());
    }

    @Test void emptySessionIsRejected() throws Exception {
        String body = Files.readString(Path.of("../docs/audit/evidence/empty.json"));
        mvc.perform(post(URL).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest());
    }

    @Test void completedPullUpWithZeroReps() throws Exception {
        String body = Files.readString(Path.of("../docs/audit/evidence/pull-up.json"));
        var response = mvc.perform(post(URL).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").doesNotExist())
                .andExpect(jsonPath("$.data.id").exists())
                .andExpect(jsonPath("$.data.logs[0].sets[0].reps").value(0))
                .andReturn().getResponse();
        System.out.println("PULL-UP " + response.getContentAsString());
    }

    @Test void workingAndDropTotals() throws Exception {
        String body = """
             {"name":"Audit","startTime":"2026-01-12T08:00:00Z","logs":[
               {"exerciseId":"a1000000-0000-0000-0000-000000000037","order":0,"sets":[
                 {"setNumber":1,"weightKg":5,"reps":10,"rpe":4,"setType":"WARMUP","isCompleted":true},
                 {"setNumber":2,"weightKg":12,"reps":10,"rpe":8,"setType":"WORKING","isCompleted":true},
                 {"setNumber":3,"weightKg":8,"reps":8,"rpe":9,"setType":"DROP","isCompleted":true}
               ]}]}
             """;
        var response = mvc.perform(post(URL).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.volumeKg").value(120))
                .andExpect(jsonPath("$.data.averageRpe").value(8))
                .andReturn().getResponse();
        System.out.println("DROP " + response.getContentAsString());
    }
}
