# Getting feedback by email

Profile has a card "Feedback" with "Rate and suggest". Until step 1 is done the page says "Feedback isn't switched on yet". After step 1 feedback is saved. After step 4 it is also emailed.

This repository is public. Never write the key or an address in a file here. Both live only in Supabase Vault.

1. **Run the migration.** Supabase Dashboard, SQL Editor: paste `supabase/migrations/20261223_feedback.sql` and run it. Running it twice does no harm.
2. **Sign up at Resend** (resend.com) with the address that should receive the feedback. Its test sender `onboarding@resend.dev` delivers only to that address.
3. **Create a key that can only send.** Resend, API Keys, Create: permission "Sending access".
4. **Store both in the Vault.** SQL Editor, with your own values:

   ```sql
   select vault.create_secret('YOUR_RESEND_KEY', 'resend_api_key');
   select vault.create_secret('YOUR_EMAIL', 'feedback_email_to');
   ```

   Clear the editor afterwards, and don't save the query.
5. **Send a test.** In the app: Profile, Rate and suggest, pick a star, Send. The email should arrive within a minute. Look in spam too.

## If no email arrives

The feedback is saved either way:

```sql
select created_at, rating, message, email_request_id from public.feedback order by created_at desc limit 5;
```

- `email_request_id` is empty: a secret is missing or has another name, or the `pg_net` extension is off (Dashboard, Database, Extensions).
- It has a number: see what Resend answered. Supabase keeps this for about six hours.

  ```sql
  select id, status_code, content, error_msg from net._http_response order by created desc limit 5;
  ```

  401 means a wrong key. 403 means the address is not the one you signed up with at Resend.

## Changing a value

```sql
select vault.update_secret((select id from vault.secrets where name = 'resend_api_key'), 'NEW_KEY');
```
