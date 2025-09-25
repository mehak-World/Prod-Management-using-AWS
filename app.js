const express = require("express");
const app = express();
const PORT = 3000;
const AWS = require('aws-sdk');
const mysql = require('mysql2/promise');
require("dotenv").config();
const multer = require("multer");

const storage = multer.memoryStorage();
const upload = multer({ storage });

app.set("view engine", "ejs");
app.use(express.urlencoded({ extended: true }));

// S3 bucket config
const s3 = new AWS.S3({
  accessKeyId: process.env.AWS_ACCESS_KEY,
  secretAccessKey: process.env.AWS_SECRET_KEY,
  region: process.env.AWS_REGION
});

// RDS config
const db = mysql.createPool({
  host: process.env.RDS_HOST,
  user: process.env.RDS_USER,
  password: process.env.RDS_PASSWORD,
  database: process.env.RDS_DATABASE,
  port: 3306
});

app.get("/products/create", async (req, res) => {
    res.render("create.ejs");
})

app.get("/products", async (req, res) => {
  // Get all the products from the database and render them
  const [rows] = await db.query("Select * from products");
  console.log(rows);
  res.render("show.ejs", {products: rows})

})

app.post("/products", upload.single('image'), async (req, res) => {
  try {
    const { title, description, price } = req.body;
    console.log(req.body);

    // Upload to S3
    const s3Result = await s3.upload({
      Bucket: process.env.S3_BUCKET,
      Key: `products/${Date.now()}_${req.file.originalname}`,
      Body: req.file.buffer, // <--- use buffer
    }).promise();

    // Insert into RDS
    await db.query(
      'INSERT INTO products (title, description, price, image_url) VALUES (?, ?, ?, ?)',
      [title, description, price, s3Result.Location]
    );

    res.send("Product created successfully!");
  } catch (err) {
    console.error(err);
    res.status(500).send("Error creating product");
  }
});

app.listen(PORT, () => {
  console.log(`The server is listening on port ${PORT}`);
});
