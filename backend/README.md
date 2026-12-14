# LEAF API backend

## Local development

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Set OPENAI_API_KEY and a strong JWT_SECRET in .env
uvicorn app.main:app --reload
```

API: `http://localhost:8000`; interactive docs: `/docs`.

## Production deployment

Deploy this backend separately from GitHub Pages using Docker on a host that supports FastAPI. Use a managed PostgreSQL database and HTTPS. Set `OPENAI_API_KEY`, `OPENAI_MODEL`, `DATABASE_URL`, `JWT_SECRET`, and `FRONTEND_ORIGINS` in the backend host's secret/environment settings. `FRONTEND_ORIGINS` should be your exact GitHub Pages origin, for example `https://YOUR-USERNAME.github.io`.

Never put API keys or database secrets in frontend files or GitHub Pages.

## Accounts and roles

The first registration in the shared database becomes the initial admin. Later registrations are regular users. Existing admins can promote/demote accounts. Passwords are hashed with Argon2. Use PostgreSQL in production; the bootstrap row lock serializes first-user registration.

## Privacy and knowledge

- Chat messages and chat histories are not written to the LEAF database.
- The current chat context exists only in frontend memory and is discarded on reload/logout.
- The OpenAI Responses request uses `store=False`; provider-side processing remains subject to the provider's API data policies.
- Shared knowledge stores only admin-approved facts/answers and source URLs.
- Knowledge saving is off by default. An admin must enable it in Settings; an admin must then explicitly save a research result.
- Accounts, roles, skills and knowledge live in the server database, not browser localStorage.

## Skills

Skills are reviewed Python modules in `app/skills/`. Each skill exports a `Skill` with `id`, `name`, `description`, `matches(text)` and `instructions`. The included `python_coder` skill writes and explains Python code; it does not execute generated code. To add a skill, create a module, register its object in `app/skills/registry.py`, then redeploy. It will appear in Admin → Skills.

Do not execute arbitrary uploaded code. A future skill that runs code needs a separate sandbox, resource/time limits and explicit permissions.
