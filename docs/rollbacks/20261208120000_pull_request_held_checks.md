20261208120000_pull_request_held_checks adds `pull_requests.held_checks`, the CI settlement a tree's wait on a person kept from the roles that push to a pull request, null on every row it finds; it touches none of the six, so the phase entry block holds over it (see [Rolling back the release that keeps a held CI settlement](#rolling-back-the-release-that-keeps-a-held-ci-settlement)).

## Rolling back the release that keeps a held CI settlement

Stop every daemon using this database before you run the block with `psql '<postgres_dsn>' -X -v ON_ERROR_STOP=1`.
It drops the held settlements and deletes the version row.
A role whose CI message a wait held then gets no message when that wait ends, and hears the head's next settlement.
Before rolling back, end each tree's wait on a person or clear its merge-forward ask: an ask recorded during a wait (`merge_forward`'s `unsent` true) is sent by no release before this one.
If you upgrade again, the migration adds the column again, null on every row.

```sql
begin;
alter table pull_requests drop column if exists held_checks;
delete from schema_version where version = 20261208120000;
commit;
```
