# WordPress Integration

This project uses **Strapi** as the headless CMS. If you are migrating from or integrating with **WordPress**, follow the steps below.

## Overview

- **Strapi** manages the API and content.
- **WordPress** can continue to be used for content authoring or as a migration source.

## Prerequisites

- Node.js
- Strapi project running




## Migrating Content

1. Export content from WordPress using the REST API.
2. Transform the data to match Strapi content types.
3. Import the data using the Strapi REST API or Entity Service.

## Running Strapi

```bash
npm install
npm run develop

```

## Environment Variables

Example:

```env
STRAPI_URL=
STRAPI_TOKEN=

DB_HOST=
DB_USER=
DB_PASSWORD=
DB_NAME=
UPLOADS_DIR=
```

## Notes

- Ensure all required content types exist in Strapi before importing.
- Categories and tags should be migrated before posts.
- Verify slugs and relationships after migration.

