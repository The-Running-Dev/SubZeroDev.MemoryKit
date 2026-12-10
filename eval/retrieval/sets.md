# Lexical retrieve on every query set

S17 `retrieve` under its chosen rule, without filler. The 4C targets (S35) are no-answer returned ≤ 0.20, recall@10 ≥ 0.90 and paraphrase recall@10 ≥ 0.70 on every set.

| Set            | Queries                                         | Recall@10 | MRR   | Paraphrase recall@10 | Distractor recall@10 | No-answer returned | Exposure | Obsolete | Errors |
| -------------- | ----------------------------------------------- | --------- | ----- | -------------------- | -------------------- | ------------------ | -------- | -------- | ------ |
| corpus         | 41 (7 paraphrase, 5 distractor, 4 no-answer)    | 0.909     | 0.870 | 0.714                | 1.000                | 0.500 (2 of 4)     | 0        | 0        | 0      |
| heldout.json   | 22 (9 paraphrase, 5 distractor, 4 no-answer)    | 0.944     | 0.917 | 1.000                | 1.000                | 0.500 (2 of 4)     | 0        | 0        | 0      |
| heldout-2.json | 34 (14 paraphrase, 7 distractor, 13 no-answer)  | 0.429     | 0.397 | 0.143                | 1.000                | 0.308 (4 of 13)    | 0        | 0        | 0      |
| heldout-3.json | 51 (17 paraphrase, 10 distractor, 24 no-answer) | 0.630     | 0.593 | 0.412                | 1.000                | 0.708 (17 of 24)   | 0        | 0        | 0      |

## heldout-3.json query by query

| Query                           | Category   | First relevant rank | Recall@10 | Returned (top 5)                                                        |
| ------------------------------- | ---------- | ------------------- | --------- | ----------------------------------------------------------------------- |
| held3-para-token-renewers       | paraphrase | 1                   | 1.000     | api-token-ttl                                                           |
| held3-para-invoice-no-room      | paraphrase | 1                   | 1.000     | error-e4012                                                             |
| held3-para-billing-db-approver  | paraphrase | —                   | 0.000     | —                                                                       |
| held3-para-price-ttl-reason     | paraphrase | 1                   | 1.000     | price-cache                                                             |
| held3-para-backup-hour          | paraphrase | 1                   | 1.000     | backup-schedule                                                         |
| held3-para-oncall-weekly        | paraphrase | —                   | 0.000     | —                                                                       |
| held3-para-flag-service         | paraphrase | 1                   | 1.000     | feature-flags                                                           |
| held3-para-trace-request        | paraphrase | 1                   | 1.000     | log-format                                                              |
| held3-para-dr-procedure         | paraphrase | —                   | 0.000     | —                                                                       |
| held3-para-preprod-name         | paraphrase | —                   | 0.000     | —                                                                       |
| held3-para-session-backend      | paraphrase | —                   | 0.000     | —                                                                       |
| held3-para-deploy-slot          | paraphrase | —                   | 0.000     | —                                                                       |
| held3-para-outbound-wait        | paraphrase | —                   | 0.000     | —                                                                       |
| held3-para-index-delay          | paraphrase | —                   | 0.000     | —                                                                       |
| held3-para-shared-broker        | paraphrase | —                   | 0.000     | —                                                                       |
| held3-para-beta-credential-life | paraphrase | —                   | 0.000     | —                                                                       |
| held3-para-beta-session-move    | paraphrase | 1                   | 1.000     | beta-session-plan                                                       |
| held3-noise-token-team          | distractor | 1                   | 1.000     | api-token-ttl, noise-token-ui, on-call                                  |
| held3-noise-release-review      | distractor | 1                   | 1.000     | release-day, noise-release-notes                                        |
| held3-noise-backup-days         | distractor | 1                   | 1.000     | backup-schedule                                                         |
| held3-noise-cached-prices       | distractor | 1                   | 1.000     | price-cache, noise-browser-cache                                        |
| held3-noise-e4-drain            | distractor | 1                   | 1.000     | error-e4012, noise-e4-codes                                             |
| held3-noise-session-database    | distractor | 2                   | 1.000     | backup-schedule, db-engine-v2, noise-session-ui                         |
| held3-noise-beta-sessions       | distractor | 1                   | 1.000     | beta-session-plan, db-engine-v2                                         |
| held3-noise-billing-owner       | distractor | 2                   | 1.000     | arch-overview, owner-billing, arch-summary, error-e4012, noise-e4-codes |
| held3-noise-message-queue       | distractor | 1                   | 1.000     | queue-v2, error-e4012                                                   |
| held3-noise-staging-name        | distractor | 1                   | 1.000     | staging-current                                                         |
| held3-none-beta-billing-owner   | no-answer  | —                   | —         | owner-billing, arch-overview, arch-summary, error-e4012                 |
| held3-none-beta-oncall-day      | no-answer  | —                   | —         | on-call                                                                 |
| held3-none-beta-log-format      | no-answer  | —                   | —         | log-format                                                              |
| held3-none-beta-price-cache     | no-answer  | —                   | —         | price-cache                                                             |
| held3-none-beta-failover        | no-answer  | —                   | —         | failover-current                                                        |
| held3-none-beta-staging         | no-answer  | —                   | —         | staging-current                                                         |
| held3-none-beta-http-timeout    | no-answer  | —                   | —         | timeout-a, timeout-b                                                    |
| held3-none-beta-flags           | no-answer  | —                   | —         | feature-flags                                                           |
| held3-none-gamma-release        | no-answer  | —                   | —         | release-day                                                             |
| held3-none-gamma-sessions       | no-answer  | —                   | —         | db-engine-v2, beta-session-plan                                         |
| held3-none-gamma-tokens         | no-answer  | —                   | —         | —                                                                       |
| held3-none-mira-phone           | no-answer  | —                   | —         | —                                                                       |
| held3-none-kestrel-disk         | no-answer  | —                   | —         | —                                                                       |
| held3-none-alp-1183             | no-answer  | —                   | —         | noise-session-ui                                                        |
| held3-none-e5031                | no-answer  | —                   | —         | —                                                                       |
| held3-none-beta-redis           | no-answer  | —                   | —         | —                                                                       |
| held3-none-beta-postgres        | no-answer  | —                   | —         | —                                                                       |
| held3-none-dns-provider         | no-answer  | —                   | —         | feature-flags, noise-token-ui                                           |
| held3-none-writer-on-duty       | no-answer  | —                   | —         | noise-release-notes                                                     |
| held3-none-checkout-sla         | no-answer  | —                   | —         | price-cache                                                             |
| held3-none-pager-tool           | no-answer  | —                   | —         | —                                                                       |
| held3-none-billing-language     | no-answer  | —                   | —         | arch-overview, owner-billing, arch-summary, error-e4012                 |
| held3-none-search-nodes         | no-answer  | —                   | —         | arch-overview, arch-summary                                             |
| held3-none-backup-encryption    | no-answer  | —                   | —         | backup-schedule, noise-backup-ui                                        |
