import assert from "node:assert/strict";
import {signInTarget} from "../js/login-id.js";
assert.deepEqual(signInTarget(" 1234-5678-9012 "),{lrn:"123456789012",role:"student"});
assert.deepEqual(signInTarget("012345678912"),{lrn:"012345678912",role:"student"});
assert.deepEqual(signInTarget("teacher@example.test"),{email:"teacher@example.test",role:"teacher"});
assert.deepEqual(signInTarget("student123"),{email:"student123@student.wordside.invalid",role:"student"});
assert.deepEqual(signInTarget("student123@student.wordside.invalid"),{email:"student123@student.wordside.invalid",role:"student"});
assert.throws(()=>signInTarget("12345678901"),/12-digit LRN/);
console.log("LRN and existing sign-in formats passed");
