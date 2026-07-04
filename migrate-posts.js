require("dotenv").config();
const mysql = require("mysql2/promise");
const axios = require("axios");

const strapi = axios.create({
  baseURL: process.env.STRAPI_URL,
  headers: {
    Authorization: `Bearer ${process.env.STRAPI_TOKEN}`,
    "Content-Type": "application/json",
  },
});

async function getCategories() {
  const res = await strapi.get("/api/categories?pagination[pageSize]=100");
  return res.data.data;
}

async function getTags() {
  const res = await strapi.get("/api/tags?pagination[pageSize]=100");
  return res.data.data;
}

async function run() {
  const db = await mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  const categories = await getCategories();
  const tags = await getTags();

  const [posts] = await db.query(`
    SELECT
      ID,
      post_title,
      post_name,
      post_content,
      post_excerpt,
      post_date
    FROM wp_posts
    WHERE post_type='post'
    AND post_status='publish'
    ORDER BY ID ASC
    LIMIT 5
  `);

  for (const post of posts) {
    console.log(`Processing: ${post.post_title}`);

    const [wpCategory] = await db.query(`
      SELECT
        t.name,
        t.slug
      FROM wp_terms t
      JOIN wp_term_taxonomy tt
        ON t.term_id = tt.term_id
      JOIN wp_term_relationships tr
        ON tr.term_taxonomy_id = tt.term_taxonomy_id
      WHERE tr.object_id = ?
      AND tt.taxonomy='category'
      LIMIT 1
    `, [post.ID]);

    let categoryId = null;

    if (wpCategory.length) {
      const category = categories.find(
        c => c.slug === wpCategory[0].slug
      );

      if (category) {
        categoryId = category.id;
      }
    }

    const [wpTags] = await db.query(`
      SELECT
        t.slug
      FROM wp_terms t
      JOIN wp_term_taxonomy tt
        ON t.term_id = tt.term_id
      JOIN wp_term_relationships tr
        ON tr.term_taxonomy_id = tt.term_taxonomy_id
      WHERE tr.object_id = ?
      AND tt.taxonomy='post_tag'
    `, [post.ID]);

    const tagIds = [];

    for (const wpTag of wpTags) {
      const tag = tags.find(t => t.slug === wpTag.slug);

      if (tag) {
        tagIds.push(tag.id);
      }
    }

    // SEO
    const [seoMeta] = await db.query(`
      SELECT
        meta_key,
        meta_value
      FROM wp_postmeta
      WHERE post_id = ?
      AND meta_key IN (
        'rank_math_title',
        'rank_math_description'
      )
    `, [post.ID]);

    const seo = {
      metaTitle: "",
      metaDescription: "",
    };

    seoMeta.forEach(item => {
      if (item.meta_key === "rank_math_title") {
        seo.metaTitle = item.meta_value;
      }

      if (item.meta_key === "rank_math_description") {
        seo.metaDescription = item.meta_value;
      }
    });

    try {
      const result = await strapi.post("/api/articles", {
        data: {
          title: post.post_title,
          slug: post.post_name,
          excerpt: post.post_excerpt || "",
          content: post.post_content || "",
          postDate: post.post_date,

          category: categoryId,

          tags: tagIds,

          seo,
        },
      });

      console.log(
        `✓ Created article ${result.data.data.id}`
      );
    } catch (err) {
      console.error(
        `✗ Failed: ${post.post_title}`
      );

      if (err.response?.data) {
        console.dir(err.response.data, {
          depth: null,
        });
      }
    }
  }

  await db.end();

  console.log("Done.");
}

run().catch(console.error);