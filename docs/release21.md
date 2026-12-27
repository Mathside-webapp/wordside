# Wordside 21
Continues the deployed v20 release. Keeps existing Moonlit Library artwork and records, removes decorative stars and witch from navigation and body, and makes the notification dialog fit its content. Bell uses cream and lavender.

- Linked publishing cards, section management, search, publication filter and sorting.
- Published work opens a details dialog with section-specific preview, students, submissions, teams, edit, archive, restore and delete. Editing across sections applies the same form to those sections.
- Question spreadsheet import supports Mathside's Questions headers, and new questions carry individual whole-number points. Randomization uses the Mathside deterministic student and work seed, preserving answer indices.
- Existing submissions freeze question, passage, rubric and score-scale edits. Students must refresh if an unanswered assessment changes its question structure. Existing unweighted work retains its original automatic scoring until edited.
- Previous/next, progress and draft recovery; correct/incorrect and partial-point controls; criteria-based essay rubrics and written feedback.
- Archived work preserves historical scores, answers and feedback. Student attachment cleanup is a separate confirmed action. Restore permits only missing learners to respond.
- Notification controls include marking all read, removing read notices, per-notice deletion and device notification enable/disable.
- Database migration 16 adds private key access restricted to owning teacher, weighted checking, transactional revision and archival, and scoped retirement of archived output paths.
- Automated tests: all frontend logic suites and v21 Supabase rollback test passed. A repeat of the older collaboration rollback was declined by the database tool; its earlier run against the initial v21 migration passed. A graphical browser was unavailable locally.
