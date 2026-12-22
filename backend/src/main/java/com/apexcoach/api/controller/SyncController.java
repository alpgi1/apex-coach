package com.apexcoach.api.controller;

import com.apexcoach.api.service.AuthenticatedUserService;
import com.apexcoach.api.service.DeletionLedger;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import java.util.List;

@RestController
@RequiredArgsConstructor
public class SyncController {
    private final AuthenticatedUserService identity;
    private final DeletionLedger ledger;

    @GetMapping("/api/v1/sync/deletions")
    public List<DeletionLedger.Deleted> changes() {
        return ledger.list(identity.getCurrentUser());
    }
}
