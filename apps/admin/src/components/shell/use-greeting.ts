import { useEffect, useState } from 'react';

// The greeting of the top bar (ADM-SET01.9), by the local time of the device: "good morning" before 11:00, "good
// afternoon" from 11:00 to 17:59, "good evening" from 18:00.
export const GREETING = {
  morning: 'morning',
  afternoon: 'afternoon',
  evening: 'evening',
} as const;
export type Greeting = (typeof GREETING)[keyof typeof GREETING];

const AFTERNOON_FROM_HOUR = 11;
const EVENING_FROM_HOUR = 18;
/** How often the greeting looks at the clock again, so a page left open turns from morning to afternoon. */
const CLOCK_TICK_MS = 60_000;

export function greetingAt(date: Date): Greeting {
  const hour = date.getHours();
  if (hour < AFTERNOON_FROM_HOUR) return GREETING.morning;
  if (hour < EVENING_FROM_HOUR) return GREETING.afternoon;
  return GREETING.evening;
}

/** The greeting for now, kept up to date once a minute. */
export function useGreeting(): Greeting {
  const [greeting, setGreeting] = useState(() => greetingAt(new Date()));

  useEffect(() => {
    const timer = setInterval(() => setGreeting(greetingAt(new Date())), CLOCK_TICK_MS);
    return () => clearInterval(timer);
  }, []);

  return greeting;
}
