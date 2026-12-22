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
import java.util.UUID;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc(addFilters = false)
@Transactional
class SyncVersionTest {
    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @MockitoBean AuthenticatedUserService identity;
    @BeforeEach void localUser() {
        when(identity.getCurrentUser()).thenReturn(users.findBySupabaseId("dev-local").orElseThrow());
    }

    @Test void stalePlanUpdateOrDeleteCannotReplaceNewerVersion() throws Exception {
        String plans="/api/v1/templates";
        String body="""
           {"clientId":"%s","name":"A","exercises":[{"exerciseId":"a1000000-0000-0000-0000-000000000037","sortOrder":0,
                 "targetSets":3,"targetRepsMin":8,"targetWeightKg":12.5}]}
           """.formatted(UUID.randomUUID());
        String response=mvc.perform(post(plans).contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.data.revision").value(0))
            .andReturn().getResponse().getContentAsString();
        String id=com.jayway.jsonpath.JsonPath.read(response,"$.data.id");
        String path=plans+"/"+id;
        String op=UUID.randomUUID().toString();
        mvc.perform(post(plans).contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.data.id").value(id));
        String update=body.replace("\"name\":\"A\"","\"name\":\"B\",\"baseRevision\":0,\"operationId\":\""+op+"\"");
        for(int i=0;i<2;i++)mvc.perform(put(path).contentType(MediaType.APPLICATION_JSON).content(update))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.revision").value(1));
        mvc.perform(put(path).contentType(MediaType.APPLICATION_JSON).content(update.replace(op,UUID.randomUUID().toString())))
            .andExpect(status().isConflict());
        mvc.perform(post(plans).contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isConflict());
        mvc.perform(delete(path).param("baseRevision","0")).andExpect(status().isConflict());
        mvc.perform(delete(path).param("baseRevision","1")).andExpect(status().isOk());
    }

    @Test void sameDayWeightRetriesAndStaleVersions() throws Exception {
        String path="/api/v1/body-weight";
        String op=UUID.randomUUID().toString();
        String body="""
            {"date":"2026-03-29","weightKg":61,"baseRevision":-1,"zone":"Europe/Istanbul","operationId":"%s"}
            """.formatted(op);
        for(int i=0;i<2;i++)mvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content(body))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.revision").value(0))
            .andExpect(jsonPath("$.data.zone").value("Europe/Istanbul"));
        String second=body.replace(op,UUID.randomUUID().toString()).replace("61,","62,");
        mvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content(second))
            .andExpect(status().isConflict());
        mvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content(second.replace("-1,","0,")))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.revision").value(1));
        mvc.perform(get(path)).andExpect(jsonPath("$.data.length()").value(1))
            .andExpect(jsonPath("$.data[0].weightKg").value(62));
    }
}
