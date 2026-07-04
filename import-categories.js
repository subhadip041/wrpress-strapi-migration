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

  const [categories] = await db.query(`
    SELECT
      t.name,
      t.slug
    FROM wp_terms t
    JOIN wp_term_taxonomy tt
      ON t.term_id = tt.term_id
    WHERE tt.taxonomy='category'
  `);

  for (const cat of categories) {
    console.log("Creating:", cat.name);

    await axios.post(
      `${process.env.STRAPI_URL}/api/categories`,
      {
        data: {
          name: cat.name,
          slug: cat.slug,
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