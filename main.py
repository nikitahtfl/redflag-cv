"""Entrypoint to run RedFlag.CV locally or in cloud PaaS."""

import os
import uvicorn


if __name__ == "__main__":
    port = int(os.getenv("PORT", "8000"))
    uvicorn.run("app.main:app", host="0.0.0.0", port=port, reload=False)
