"use client";

import { useState } from "react";
import { Art, Pill, Title } from "./ui";

// Top of the Events page. The name is carried into the full form, which asks for dates,
// accounts and whether the event counts toward monthly totals.
export function EventsIntro({ onStart }: { onStart: (name: string) => void }) {
  const [name, setName] = useState("");
  return (
    <div className="relative mb-10">
      <div className="pointer-events-none absolute -top-4 right-0 flex items-start lg:right-6 lg:gap-24" aria-hidden>
        <Art name="flower" className="mt-7 h-auto w-11 lg:mt-6 lg:w-[180px]" />
        <Art name="orbit-events" className="h-auto w-20 lg:w-[280px]" />
      </div>
      <Title>Events</Title>
      <p className="mt-3 max-w-[520px] text-[15px] leading-relaxed text-text lg:text-base">
        An event groups spending that isn&apos;t part of a normal month. Start one here, then assign
        transactions to it.
      </p>
      <form
        className="relative mt-5 flex max-w-[480px] gap-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          onStart(name.trim());
          setName("");
        }}
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={60}
          placeholder="Event name"
          aria-label="Event name"
          className="h-[42px] min-w-0 flex-1 rounded-full border border-border-strong bg-transparent px-5 text-base text-text placeholder:text-muted"
        />
        <Pill type="submit">Start event</Pill>
      </form>
    </div>
  );
}
