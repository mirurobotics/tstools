#!/usr/bin/env node
import { run } from "./commands/root.js";

process.exitCode = run(process.argv.slice(2));
