import { studentBatch } from "../_shared/student-batch.ts";
import { manage } from "../_shared/management.ts";
Deno.serve(studentBatch("reset",manage("reset-student-password")));
