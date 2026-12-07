"use strict";
/**
 * The sizes a file meets on its way in, held against each other (shared/http/body-limits.js): the
 * proxy's cap is the one in ops/nginx, it is above the hard cap, and what a stranger can send stays
 * within what the virus scanner reads. The "works locally, fails live with a 413" bug is two of
 * these disagreeing.
 */
const fs = require("node:fs");
const path = require("node:path");
const {
  PROXY_BODY_CAP,
  UPLOAD_HARD_CAP,
  SCANNED_UPLOAD_CAP,
  ONBOARDING_FILE_CAP,
  MAIL_ATTACHMENT_CAP,
  UPLOAD_CAPS,
  describeBytes,
  MB,
} = require("../../src/shared/http/body-limits");

const megabytes = (size) => {
  const m = /^(\d+)m$/i.exec(size);
  if (!m) throw new Error(`not a size in megabytes: ${size}`);
  return Number(m[1]) * MB;
};

describe("the proxy", () => {
  const conf = fs.readFileSync(path.join(__dirname, "../../ops/nginx/mycity.conf"), "utf8");
  const set = [...conf.matchAll(/^\s*client_max_body_size\s+(\S+);/gm)].map((m) => m[1]);

  test("nginx sets one body limit, and it is the one the app documents", () => {
    expect(set).toEqual([PROXY_BODY_CAP]);
  });

  test("it is above the hard cap by room for the form around the file", () => {
    expect(megabytes(PROXY_BODY_CAP)).toBeGreaterThan(UPLOAD_HARD_CAP);
    expect(megabytes(PROXY_BODY_CAP) - UPLOAD_HARD_CAP).toBeGreaterThanOrEqual(5 * MB);
  });

  test("no host file overrides it", () => {
    const dir = path.join(__dirname, "../../ops/nginx");
    for (const file of fs.readdirSync(dir)) {
      if (file === "mycity.conf") continue;
      expect(fs.readFileSync(path.join(dir, file), "utf8")).not.toMatch(/client_max_body_size/);
    }
  });
});

describe("the caps", () => {
  test("the hard cap is 50 MB and no purpose is above it", () => {
    expect(UPLOAD_HARD_CAP).toBe(50 * MB);
    for (const [purpose, cap] of Object.entries(UPLOAD_CAPS)) {
      expect({ purpose, within: cap <= UPLOAD_HARD_CAP }).toEqual({ purpose, within: true });
    }
  });

  test("staff documents and attachments take 50 MB", () => {
    expect(UPLOAD_CAPS.document).toBe(50 * MB);
    expect(UPLOAD_CAPS.attachment).toBe(50 * MB);
  });

  test("what a stranger sends stays within what the scanner reads", () => {
    expect(SCANNED_UPLOAD_CAP).toBe(25 * MB);
    expect(UPLOAD_CAPS.cv).toBeLessThanOrEqual(SCANNED_UPLOAD_CAP);
    expect(UPLOAD_CAPS.assessment_answer).toBeLessThanOrEqual(SCANNED_UPLOAD_CAP);
    expect(ONBOARDING_FILE_CAP).toBeLessThanOrEqual(SCANNED_UPLOAD_CAP);
  });

  test("a mail attachment stays at what a mail server takes", () => {
    expect(MAIL_ATTACHMENT_CAP).toBe(25 * MB);
  });

  test("a limit is told in whole megabytes", () => {
    expect(describeBytes(50 * MB)).toBe("50 MB");
    expect(describeBytes(512 * 1024)).toBe("512 KB");
  });
});
