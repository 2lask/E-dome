import "./no-network.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createAdmin, ADMIN_UA } from "../shared/supabase-admin.mjs";

test("helpers admin : User-Agent neutre, comptage par content-range (fetch simulé)", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return { status: 206, headers: new Map([["content-range", "0-0/1234"]]), text: async () => "" };
  };
  const admin = createAdmin({ url: "https://abc.supabase.co/", serviceKey: "cle-de-test", fetchImpl });
  assert.equal(await admin.countRows("property_events", "created_at=gte.x"), 1234);
  assert.equal(calls[0].init.method, "HEAD");
  assert.equal(calls[0].init.headers["User-Agent"], ADMIN_UA);
  assert.equal(calls[0].init.headers.Prefer, "count=exact");
  assert.equal(calls[0].url, "https://abc.supabase.co/rest/v1/property_events?select=id&created_at=gte.x");
  assert.throws(() => createAdmin({ url: "", serviceKey: "" }));
});
