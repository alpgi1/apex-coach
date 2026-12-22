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


import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

// Verify the corrected contract with PostgreSQL 17 and the local V4 fixture user.
// Never use a production database. The transaction rolls back after each test.
@SpringBootTest
@AutoConfigureMockMvc(addFilters = false)
@Transactional
class WorkoutIntegrityTest {
    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @MockitoBean AuthenticatedUserService identity;
    private static final String URL = "/api/v1/workouts";
    @BeforeEach void localUser() {
        when(identity.getCurrentUser()).thenReturn(users.findBySupabaseId("dev-local").orElseThrow());
    }

    @Test void emptySessionIsRejected() throws Exception {
        String body = """
            {"name":"Test 2","startTime":"2026-12-22T13:43:36.588Z","endTime":"2026-12-22T13:43:39.109Z","bodyweightKg":null,"notes":null,"logs":[]}
            """;
        mvc.perform(post(URL).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest());
    }

    @Test void completedPullUpWithZeroReps() throws Exception {
        String body = """
            {"name":"Test","startTime":"2026-12-22T13:41:40.198Z","endTime":"2026-12-22T13:41:55.290Z","bodyweightKg":null,"notes":null,"logs":[{"exerciseId":"a1000000-0000-0000-0000-000000000007","order":0,"notes":null,"sets":[{"setNumber":1,"weightKg":0,"reps":0,"rpe":null,"setType":"WORKING","restDurationSeconds":null,"isCompleted":true}]}]}
            """;
        mvc.perform(post(URL).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest());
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
                .andExpect(jsonPath("$.data.volumeKg").value(184))
                .andExpect(jsonPath("$.data.averageRpe").value(8.5))
                .andReturn().getResponse();
        System.out.println("DROP " + response.getContentAsString());
    }

    @Test void retryAndDeletionAreIdempotent() throws Exception {
        String body = """
        {"name":"Run","clientId":"f31406d5-338a-41b9-93ac-409af7078b58","startTime":"2026-01-12T08:00:00Z",
         "logs":[{"exerciseId":"a2000000-0000-4000-8000-000000000001","order":0,"station":"Park",
         "sets":[{"setNumber":1,"weightKg":0,"reps":0,"metric":{"kind":"cardio","durationSec":720,"distanceM":2000},
         "setType":"WORKING","isCompleted":true}]}]}
        """;
        var first = mvc.perform(post(URL).contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.data.logs[0].sets[0].metric.durationSec").value(720))
            .andExpect(jsonPath("$.data.logs[0].station").value("Park"))
            .andReturn().getResponse().getContentAsString();
        String id = com.jayway.jsonpath.JsonPath.read(first,"$.data.id");
        mvc.perform(post(URL).contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(jsonPath("$.data.id").value(id));
        mvc.perform(delete(URL+"/"+id)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/sync/deletions")).andExpect(jsonPath("$[0].remoteId").value(id));
        mvc.perform(post(URL).contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isGone());
    }

    @Test void fixedAndReversedPlanRanges() throws Exception {
        String body = """
         {"name":"Plan","exercises":[{"exerciseId":"a1000000-0000-0000-0000-000000000037","sortOrder":0,
          "targetSets":3,"targetRepsMin":8,"targetWeightKg":12.5}]}
         """;
        mvc.perform(post("/api/v1/templates").contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.data.exercises[0].targetWeightKg").value(12.5));
        mvc.perform(post("/api/v1/templates").contentType(MediaType.APPLICATION_JSON)
            .content(body.replace("8,","8,\"targetRepsMax\":6,"))).andExpect(status().isBadRequest());
    }

    @Test void cardioPlanRoundTrip() throws Exception {
        String body = """
         {"name":"Koşu","exercises":[{"exerciseId":"a2000000-0000-4000-8000-000000000001","sortOrder":0,
          "targetSets":1,"targetRepsMin":1,"targetDurationSec":720,"targetDistanceM":2000}]}
         """;
        mvc.perform(post("/api/v1/templates").contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.data.exercises[0].targetDurationSec").value(720))
            .andExpect(jsonPath("$.data.exercises[0].targetDistanceM").value(2000));
    }

    @Test void cursorKeepsEqualTimestampsEvenWhenFirstPageIsDeleted() throws Exception {
        String body = """
            {"name":"cursor","startTime":"2026-06-01T08:00:00Z","logs":[
              {"exerciseId":"a1000000-0000-0000-0000-000000000037","order":0,"sets":[
                {"setNumber":1,"weightKg":5,"reps":5,"setType":"WORKING","isCompleted":true}]}]}
            """;
        for(int i=0;i<3;i++) mvc.perform(post(URL).contentType(MediaType.APPLICATION_JSON).content(body))
              .andExpect(status().isCreated());
        String first = mvc.perform(get(URL).param("size","1")).andExpect(status().isOk())
              .andReturn().getResponse().getContentAsString();
        String id = com.jayway.jsonpath.JsonPath.read(first,"$.data.content[0].id");
        mvc.perform(delete(URL+"/"+id)).andExpect(status().isOk());
        mvc.perform(get(URL).param("beforeTime","2026-06-01T08:00:00Z").param("beforeId",id))
              .andExpect(status().isOk()).andExpect(jsonPath("$.data.content.length()").value(2));
    }
}
