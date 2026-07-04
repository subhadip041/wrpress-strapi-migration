require("dotenv").config();
const mysql = require("mysql2/promise");
const axios = require("axios");

async function run() {
  const db = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  const [tags] = await db.query(`
    SELECT
      t.name,
      t.slug
    FROM wp_terms t
    JOIN wp_term_taxonomy tt
      ON t.term_id = tt.term_id
    WHERE tt.taxonomy='post_tag'
  `);

  for (const tag of tags) {
    console.log("Creating tag:", tag.name);

    await axios.post(
      `${process.env.STRAPI_URL}/api/tags`,
      {
        data: {
          name: tag.name,
          slug: tag.slug,
        },
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.STRAPI_TOKEN}`,
        },
      }
    );
  }

  await db.end();
}

run().catch(console.error);