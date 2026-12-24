import { studentBatch } from "../_shared/student-batch.ts";
import { provision } from "../_shared/provision.ts";
Deno.serve(studentBatch("create",provision("student")));
