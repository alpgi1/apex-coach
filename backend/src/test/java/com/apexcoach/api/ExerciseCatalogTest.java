package com.apexcoach.api;

import com.apexcoach.api.entity.User;
import com.apexcoach.api.repository.UserRepository;
import com.apexcoach.api.service.AuthenticatedUserService;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc(addFilters = false)
@Transactional
class ExerciseCatalogTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired UserRepository users;
    @MockitoBean AuthenticatedUserService identity;
    private static final String PATH = "/api/v1/exercises";
    private static final String BODY = """
            {"name":"Fixture row","primaryMuscleGroup":"BACK","equipment":"DUMBBELL","category":"COMPOUND",
             "idealRepsMin":1,"idealRepsMax":10,"measurement":"strength","loadPattern":"sides","archived":false}
            """;
    private static final String BUILT_IN = PATH+"/a1000000-0000-0000-0000-000000000037";

    @BeforeEach void login() {
        var jwt = Jwt.withTokenValue("local").subject("dev-local").header("alg","none").build();
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt, java.util.List.of()));
        when(identity.getCurrentUser()).thenReturn(users.findBySupabaseId("dev-local").orElseThrow());
    }

    @AfterEach void logout() { SecurityContextHolder.clearContext(); }

    @Test void retriesKeepOnePersonalRowAndArchiveDoesNotErase() throws Exception {
        String path=PATH+"/"+UUID.randomUUID();
        for (int i=0;i<2;i++) mvc.perform(put(path).contentType(MediaType.APPLICATION_JSON).content(BODY))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.isCustom").value(true));
        mvc.perform(get(PATH).param("name","Fixture").param("equipment","DUMBBELL"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.length()").value(1));
        mvc.perform(get(PATH).param("name","Fixture").param("equipment","MACHINE"))
                .andExpect(jsonPath("$.data.length()").value(0));
        mvc.perform(put(path).contentType(MediaType.APPLICATION_JSON).content(BODY.replace("false","true")))
                .andExpect(status().isOk());
        mvc.perform(get(path)).andExpect(jsonPath("$.data.archived").value(true));
        when(identity.getCurrentUser()).thenReturn(User.builder().id(UUID.randomUUID()).build());
        mvc.perform(get(path)).andExpect(status().isNotFound());
        mvc.perform(get(PATH).param("name","Fixture")).andExpect(jsonPath("$.data.length()").value(0));
        logout();
        mvc.perform(get(path)).andExpect(status().isNotFound());
    }

    @Test void builtInCannotBeOverwrittenAndFeedbackIsDeduplicated() throws Exception {
        mvc.perform(put(BUILT_IN).contentType(MediaType.APPLICATION_JSON).content(BODY)).andExpect(status().isNotFound());
        for (String reason:java.util.List.of("media","guide")) {
            mvc.perform(put(BUILT_IN+"/feedback").contentType(MediaType.APPLICATION_JSON)
                    .content("{\"version\":2,\"reason\":\""+reason+"\"}")).andExpect(status().isNoContent());
        }
        assertEquals(1,jdbc.queryForObject("SELECT count(*) FROM exercise_feedback WHERE content_version=2",Integer.class));
        mvc.perform(put(BUILT_IN+"/feedback").contentType(MediaType.APPLICATION_JSON)
                .content("{\"version\":0,\"reason\":\"other\"}")).andExpect(status().isBadRequest());
    }

    @Test void archiveReplayDoesNotReapplyAndStaleEditCannotRestore() throws Exception {
        String path=PATH+"/"+UUID.randomUUID();
        String create=BODY.replace("{","{\"baseRevision\":-1,\"operationId\":\""+UUID.randomUUID()+"\",");
        for(int i=0;i<2;i++) mvc.perform(put(path).contentType(MediaType.APPLICATION_JSON).content(create))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.revision").value(0));
        String archive=BODY.replace("false","true").replace("{","{\"baseRevision\":0,\"operationId\":\""+UUID.randomUUID()+"\",");
        for(int i=0;i<2;i++) mvc.perform(put(path).contentType(MediaType.APPLICATION_JSON).content(archive))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.revision").value(1));
        mvc.perform(put(path).contentType(MediaType.APPLICATION_JSON).content(BODY.replace("{","{\"baseRevision\":0,")))
                .andExpect(status().isConflict());
        mvc.perform(get(path)).andExpect(jsonPath("$.data.archived").value(true));
    }

    @Test void ownerCanEditButAnotherAccountCannotOverwrite() throws Exception {
        String path = PATH+"/"+UUID.randomUUID();
        mvc.perform(put(path).contentType(MediaType.APPLICATION_JSON).content(BODY)).andExpect(status().isOk());
        User other = users.saveAndFlush(User.builder().supabaseId("other-catalog").email("other@fixture.local").name("Other").build());
        when(identity.getCurrentUser()).thenReturn(other);
        mvc.perform(put(path).contentType(MediaType.APPLICATION_JSON).content(BODY)).andExpect(status().isNotFound());
    }
}
