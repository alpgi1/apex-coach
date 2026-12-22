package com.apexcoach.api.service;

import com.apexcoach.api.dto.request.AiChatRequest;
import com.apexcoach.api.entity.*;
import com.apexcoach.api.entity.enums.MuscleGroup;
import com.apexcoach.api.exception.GeminiApiException;
import com.apexcoach.api.exception.WriteConflict;
import com.apexcoach.api.repository.UserRepository;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest
class CoachPrivacyTest {
    @Autowired private JdbcTemplate sql;
    @Autowired private UserDeletionService lifecycle;
    @Autowired private UserRepository users;
    @Autowired private CoachTurnStore turns;
    private final GeminiService provider=mock(GeminiService.class);
    private final TrainingContextService context=mock(TrainingContextService.class);
    private final AuthenticatedUserService identity=mock(AuthenticatedUserService.class);
    private AiCoachService coach;
    private User user;
    private final String subject=UUID.randomUUID().toString();
    private final UUID id=UUID.randomUUID();
    private final AiChatRequest general=new AiChatRequest("Merhaba",List.of(),null,null);
    private final TrainingContextService.TrainingContext sample=
            new TrainingContextService.TrainingContext("5 × 10 kg",1,false,"a".repeat(64));

    @BeforeEach void setup(){
        lifecycle.provision(subject,subject+"@example.invalid");
        user=users.findBySupabaseId(subject).orElseThrow();
        coach=new AiCoachService(provider,context,identity,turns);
        when(identity.getCurrentUser()).thenReturn(user);
        when(provider.generateContent(anyString(),anyList(),anyDouble(),anyInt()))
            .thenReturn(new GeminiService.GeminiResult("ok",1));
    }
    @AfterEach void clean(){
        sql.update("DELETE FROM users WHERE supabase_id=?",subject);
    }

    @Test void missingConsentDoesNotAttachProfileOrTraining(){
        coach.chat(id,general);
        verifyNoInteractions(context);
        verify(provider).generateContent(argThat(prompt->!prompt.contains(user.getEmail())),
                argThat(messages -> messages.size()==1 && messages.getFirst().parts().size()==1 &&
                        messages.getFirst().parts().getFirst().text().equals("Merhaba")),anyDouble(),anyInt());
    }
    @Test void previewIsLocalToOurBackendAndConsentIsBoundToItsExactContents(){
        when(context.buildContextSummary(user,7)).thenReturn(sample);
        assertThat(coach.preview(7)).isEqualTo(sample);
        verifyNoInteractions(provider);
        when(context.buildChatContext(user)).thenReturn(sample);
        assertThatThrownBy(()->coach.chat(id,new AiChatRequest("test",List.of(),true,null)))
                .isInstanceOf(WriteConflict.class);
        assertThatThrownBy(()->coach.chat(id,new AiChatRequest("test",List.of(),true,"b".repeat(64))))
                .isInstanceOf(WriteConflict.class);
        verifyNoInteractions(provider);
        coach.chat(id,new AiChatRequest("test",List.of(),true,sample.digest()));
        verify(provider).generateContent(anyString(),
                argThat(messages->messages.getFirst().parts().getLast().text().equals(sample.text())),anyDouble(),anyInt());
    }
    @Test void thirtyLostRepliesAreReplayedAndChangedMessagesAreRejected(){
        when(context.buildChatContext(user)).thenReturn(sample);
        for(int i=0;i<30;i++){
            UUID msg=UUID.randomUUID();
            var request=new AiChatRequest("turn "+i,List.of(),true,sample.digest());
            var first=coach.chat(msg,request);
            assertThat(coach.chat(msg,request)).isEqualTo(first);
            assertThatThrownBy(()->coach.chat(msg,general)).isInstanceOf(WriteConflict.class);
        }
        verify(provider,times(30)).generateContent(anyString(),anyList(),anyDouble(),anyInt());
        verify(context,times(30)).buildChatContext(user);
        sql.update("UPDATE coach_turns SET expires_at=now() WHERE user_id=?",user.getId());
        turns.purgeExpired();
        assertThat(sql.queryForObject("SELECT count(*) FROM coach_turns WHERE user_id=?",Integer.class,user.getId())).isZero();
    }
    @Test void parallelDuplicateDoesNotCallProviderAndTemporaryFailureCanBeRetried(){
        var reply=turns.once(user.getId(),id,general,()->{
            assertThatThrownBy(()->coach.chat(id,general)).isInstanceOf(WriteConflict.class);
            verifyNoInteractions(provider);
            return new com.apexcoach.api.dto.response.AiChatResponse("cached",1);
        });
        assertThat(coach.chat(id,general)).isEqualTo(reply);
        UUID next=UUID.randomUUID();
        when(provider.generateContent(anyString(),anyList(),anyDouble(),anyInt()))
                .thenThrow(new GeminiApiException("temporary")).thenReturn(new GeminiService.GeminiResult("ok",1));
        assertThatThrownBy(()->coach.chat(next,general)).isInstanceOf(GeminiApiException.class);
        assertThat(coach.chat(next,general).message()).isEqualTo("ok");
    }
    @Test void previewCapsSessionsAndHidesCustomNamesNotesAndBodyMeasurements(){
        var exercise=Exercise.builder().name("private name").isCustom(true).primaryMuscleGroup(MuscleGroup.CORE).build();
        var set=WorkoutSet.builder().isCompleted(true).weightKg(BigDecimal.valueOf(12)).reps(5).build();
        var log=ExerciseLog.builder().exercise(exercise).notes("private note").sets(List.of(set)).build();
        var session=WorkoutSession.builder().bodyweightKg(BigDecimal.valueOf(123.45))
                .startTime(Instant.parse("2026-01-01T00:00:00Z")).name("private title").logs(List.of(log)).build();
        var summary=TrainingContextService.formatSessions(Collections.nCopies(21,session),7);
        assertThat(summary.partial()).isTrue();
        assertThat(summary.workoutsAnalyzed()).isEqualTo(20);
        assertThat(summary.text()).contains("12 kg × 5").doesNotContain("private","123.45");
        assertThat(summary.digest()).hasSize(64);
    }
}
