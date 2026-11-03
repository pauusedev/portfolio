/*
# Create contact message intake table

1. New Tables
- `public.contact_messages`
- `id` (uuid, primary key): Internal identifier for each submission.
- `name` (text): Visitor's name, limited to 120 characters.
- `email` (text): Visitor's reply address, limited to 320 characters.
- `message` (text): Visitor's message, limited to 4,000 characters.
- `created_at` (timestamptz): Time the message was submitted.

2. Security
- Enable row-level security on `public.contact_messages`.
- Grant only INSERT access to the anonymous and authenticated browser roles.
- Do not grant browser SELECT, UPDATE, or DELETE access; submitted messages are write-only from the public site.
- Add one INSERT policy for public contact submissions.

3. Important Notes
- This is a no-sign-in contact form, so anonymous visitors must be able to submit.
- Length checks protect the database boundary in addition to the form's client-side validation.
*/

CREATE TABLE IF NOT EXISTS public.contact_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 320),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 4000),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

GRANT INSERT ON public.contact_messages TO anon, authenticated;

DROP POLICY IF EXISTS "Public visitors can submit contact messages" ON public.contact_messages;
CREATE POLICY "Public visitors can submit contact messages"
ON public.contact_messages
FOR INSERT
TO anon, authenticated
WITH CHECK (true);
