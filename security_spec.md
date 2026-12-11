# Especificação de Segurança (TDD) — EscalaLegal

## 1. Invariantes de Dados
1. Toda coleção (`establishments`, `sectors`, `roles`, `shifts`, `employees`, `schedules`, `schedules/{scheduleId}/rows`) pertence exclusivamente ao usuário autenticado (`ownerId == request.auth.uid`) com e-mail verificado (`email_verified == true`) para escrita.
2. Uma função (`Role`) só pode existir vinculada a um setor (`Sector`) existente e pertencente ao mesmo `ownerId`.
3. Um turno (`Shift`) só pode existir vinculado a um setor existente (e, quando especificado, a uma função existente) do mesmo `ownerId`.
4. Um colaborador (`Employee`) só pode existir vinculado a um setor e função existentes do mesmo `ownerId`.
5. Uma linha de escala (`ScheduleRow`) só pode ser criada, alterada ou excluída enquanto a escala pai (`Schedule`) existir, pertencer ao mesmo `ownerId` e estiver com `status == 'draft'`.
6. Escalas com `status == 'finalized'` são imutáveis (Terminal State Locking).
7. Timestamps (`createdAt`, `updatedAt`) devem sempre corresponder a `request.time`, e `createdAt` e `ownerId` são imutáveis após a criação.

## 2. Payloads Adversariais ("Dirty Dozen")
1. **Identity Spoofing (Create)**: Criar `Employee` com `ownerId` de outro usuário -> `PERMISSION_DENIED`.
2. **Unverified Email Write**: Usuário com `email_verified: false` tentando criar `Sector` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection**: Criar `Sector` enviando campo extra `isAdmin: true` -> `PERMISSION_DENIED`.
4. **ID Poisoning**: Ler/escrever documento com ID > 128 chars ou caracteres inválidos (`../admin`) -> `PERMISSION_DENIED`.
5. **Orphan Role Creation**: Criar `Role` apontando para `sectorId` inexistente ou de outro usuário -> `PERMISSION_DENIED`.
6. **Orphan Employee Creation**: Criar `Employee` apontando para `roleId` inexistente -> `PERMISSION_DENIED`.
7. **Unbounded Array Attack**: Criar `Establishment` com `operatingDays` contendo 50 itens ou item não-string -> `PERMISSION_DENIED`.
8. **Client Timestamp Forgery**: Criar `Schedule` com `createdAt` retroativo diferente de `request.time` -> `PERMISSION_DENIED`.
9. **Immutable Owner Mutation**: Atualizar `Employee` tentando alterar `ownerId` -> `PERMISSION_DENIED`.
10. **Terminal State Violation**: Atualizar `Schedule` ou `ScheduleRow` quando `Schedule.status == 'finalized'` -> `PERMISSION_DENIED`.
11. **Blanket List Query**: Tentar listar `employees` sem filtro `where('ownerId', '==', uid)` -> `PERMISSION_DENIED`.
12. **Type/Boundary Poisoning**: Enviar `Shift` com `startTime` inválido (`"99:99"`) ou `name` de 5000 caracteres -> `PERMISSION_DENIED`.
