
import { existsSync } from "node:fs";
import { resolve } from "node:path";

import {
  transcribe,
  modelStatus,
  downloadModel,
} from "../packages/transcribe/dist/index.js";

function formatTime(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const milliseconds = ms % 1000;

  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(milliseconds).padStart(3, "0")}`;
}

async function main() {
  const args = process.argv.slice(2);
  const noneMode = args.includes("--none");
  const fileArgs = args.filter((arg) => arg !== "--none");

  if (fileArgs.length !== 1) {
    console.error(
      "Usage: node examples/transcribe-file.mjs [--none] <path-to-media-file>",
    );
    process.exitCode = 1;
    return;
  }

  const inputPath = resolve(fileArgs[0]);

  if (!existsSync(inputPath)) {
    console.error(`File not found: ${inputPath}`);
    process.exitCode = 1;
    return;
  }

  let config;

  if (noneMode) {
    config = { kind: "none" };
    console.log("Transcription disabled. Checking media duration...");
  } else {
    const model = "english-fast";
    const status = modelStatus(model);

    if (!status.installed) {
      console.log(`Model "${model}" is not installed. Downloading...`);

      await downloadModel(model, {
        onProgress: (fraction) => {
          const percentage = Math.round(fraction * 100);
          process.stdout.write(`\rDownloading model: ${percentage}%`);
        },
      });

      console.log("\nModel download complete.");
    } else {
      console.log(`Model "${model}" is already installed.`);
    }

    config = { kind: "local", model };
  }

  const result = await transcribe(inputPath, config);

  console.log("\nTranscript:");

  if (result.segments.length === 0) {
    console.log("No transcript segments.");
  } else {
    for (const segment of result.segments) {
      console.log(
        `[${formatTime(segment.startMs)} - ${formatTime(segment.endMs)}] ${segment.text}`,
      );
    }
  }

  if (result.gaps.length > 0) {
    console.log("\nGaps:");

    for (const gap of result.gaps) {
      console.log(
        `[${formatTime(gap.startMs)} - ${formatTime(gap.endMs)}] ${gap.reason}`,
      );
    }
  }

  console.log(`\nEngine: ${result.engine}`);
}

main().catch((error) => {
  console.error("\nTranscription failed:", error.message);
  process.exitCode = 1;
});
