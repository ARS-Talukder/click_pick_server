const express = require('express');
const cors = require('cors');
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
require('dotenv').config();

const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.rgycbvm6.mongodb.net/?appName=Cluster0`;

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.gycbvm6.mongodb.net/?appName=Cluster0`;

const client = new MongoClient(uri, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
    }
});


async function run() {
    try {
        await client.connect();
        const productCollection = client.db("click_pick").collection("products");
        const categoryCollection = client.db("click_pick").collection("categories");
        const SpecialCategoryCollection = client.db("click_pick").collection("specials");
        const IconicCategoryCollection = client.db("click_pick").collection("iconic");
        const orderCollection = client.db("click_pick").collection("orders");
        const customerCollection = client.db("click_pick").collection("customers");
        const bannerCollection = client.db("click_pick").collection("banner");
        const couponCollection = client.db("click_pick").collection("coupon");

        // Configure the storage engine for multer
        const storage = multer.diskStorage({
            destination: (req, file, cb) => {
                const uploadPath = path.join(__dirname, 'uploads'); // Path to store images
                // Ensure the 'uploads' folder exists
                if (!fs.existsSync(uploadPath)) {
                    fs.mkdirSync(uploadPath);
                }
                cb(null, uploadPath); // Save in 'uploads' folder
            },
            filename: (req, file, cb) => {
                cb(null, Date.now() + path.extname(file.originalname)); // Use a timestamp as the filename
            },
        });

        const upload = multer({ storage });

        // Create an endpoint for uploading images
        app.post('/upload', upload.single('image'), (req, res) => {
            if (!req.file) {
                return res.status(400).json({ error: "No file uploaded" });
            }
            res.json({ filePath: `/uploads/${req.file.filename}` });
        });

        // Set up static folder to serve images
        app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

        // Create an endpoint to delete an image
        app.delete('/delete', async (req, res) => {
            const { imageUrl } = req.body;
            const imagePath = `./uploads/${imageUrl.split('/').pop()}`;

            try {
                fs.unlinkSync(imagePath); // Delete file
                res.json({ success: true, message: "Image deleted successfully" });
            } catch (err) {
                res.status(500).json({ success: false, message: "Failed to delete image" });
            }
        });



        // all the APIs are written here
        //Get all Products
        app.get('/products', async (req, res) => {
            const products = await productCollection.find().toArray();
            res.send(products);
        })
        //Get all Products with pagination
        app.get('/products_paginated', async (req, res) => {
            const page = parseInt(req.query.page);
            const limit = parseInt(req.query.limit);

            const skip = (page - 1) * limit;

            const totalProducts = await productCollection.countDocuments();

            const products = await productCollection
                .find()
                .skip(skip)
                .limit(limit)
                .toArray();

            res.send({
                products,
                totalProducts
            });
        });
        //Get specific product
        app.get('/product/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };
            const product = await productCollection.findOne(query);
            res.send(product);
        })
        //Delete Product
        app.delete('/product-delete/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };
            const result = await productCollection.deleteOne(query);
            res.send(result);

        })

        //Search Product
        app.get("/products/search", async (req, res) => {
            try {
                const search = req.query.q?.trim();

                const page = parseInt(req.query.page) || 1;
                const limit = parseInt(req.query.limit) || 30;

                const skip = (page - 1) * limit;

                if (!search) {
                    return res.send({
                        products: [],
                        totalProducts: 0
                    });
                }

                const query = {
                    $or: [
                        { name: { $regex: search, $options: "i" } },
                        { category: { $regex: search, $options: "i" } },
                        {
                            "description.description_title": {
                                $regex: search,
                                $options: "i",
                            },
                        },
                        {
                            "description.description_details": {
                                $regex: search,
                                $options: "i",
                            },
                        },
                        {
                            "description.specificDescription.text": {
                                $regex: search,
                                $options: "i",
                            },
                        },
                        {
                            "whyBest.text": {
                                $regex: search,
                                $options: "i",
                            },
                        },
                        {
                            "productColor.text": {
                                $regex: search,
                                $options: "i",
                            },
                        },
                    ],
                };

                const totalProducts = await productCollection.countDocuments(query);

                const products = await productCollection
                    .find(query)
                    .skip(skip)
                    .limit(limit)
                    .toArray();

                res.send({
                    products,
                    totalProducts
                });

            } catch (error) {
                console.error(error);
                res.status(500).send({ message: "Something went wrong." });
            }
        });
        // Search Autocomplete suggestions
        app.get("/products/suggestions", async (req, res) => {
            try {
                const search = req.query.q?.trim();

                if (!search) {
                    return res.send([]);
                }

                const products = await productCollection.find({
                    name: {
                        $regex: search,
                        $options: "i"
                    }
                })
                    .limit(8)
                    .toArray();

                const suggestions = products.map(product => ({
                    _id: product._id,
                    name: product.name
                }));

                res.send(suggestions);

            } catch (error) {
                console.error(error);
                res.status(500).send({ message: "Something went wrong." });
            }
        });
        //Add product
        app.post('/products', async (req, res) => {
            const newProduct = req.body;
            const result = await productCollection.insertOne(newProduct);
            res.send(result);
        })
        //Edit Product image
        app.patch('/product_image/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };
            const images = req.body;
            const updatedDoc = {
                $set: {
                    images: images
                }
            }
            const result = await productCollection.updateOne(query, updatedDoc);
            res.send(result)
        })
        //Edit product
        app.patch('/edit_product/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };
            const { name, category, price, discount, discount_price, shippingCharge, subtitle, whyBest, images, description } = req.body;
            const updatedDoc = {
                $set: {
                    name: name,
                    category: category,
                    price: price,
                    discount: discount,
                    discount_price: discount_price,
                    shippingCharge: shippingCharge,
                    subtitle: subtitle,
                    whyBest: whyBest,
                    images: images,
                    description: description
                }
            }
            const result = await productCollection.updateOne(query, updatedDoc);
            res.send(result)
        })




        //Get all Categories
        app.get('/categories', async (req, res) => {
            const categories = await categoryCollection.find().toArray();
            res.send(categories);
        })
        //Get all Categories with pagination
        app.get('/categories_paginated', async (req, res) => {
            const page = parseInt(req.query.page) || 1;
            const limit = parseInt(req.query.limit) || 10;

            const skip = (page - 1) * limit;

            const totalCategories = await categoryCollection.countDocuments();

            const categories = await categoryCollection
                .find()
                .skip(skip)
                .limit(limit)
                .toArray();

            const categoriesWithCount = await Promise.all(
                categories.map(async (category) => {
                    const totalProducts = await productCollection.countDocuments({
                        category: category.name
                    });

                    return {
                        ...category,
                        totalProducts
                    };
                })
            );

            res.send({
                categories: categoriesWithCount,
                totalCategories
            });
        });
        //Get Products of specific Category
        app.get('/category/:name', async (req, res) => {
            const name = req.params.name;
            const query = { category: name };
            const products = await productCollection.find(query).toArray();
            res.send(products);
        })
        // Edit Category name of a product
        app.patch("/product_category/:id", async (req, res) => {
            const id = req.params.id;
            const { category } = req.body;

            const result = await productCollection.updateOne(
                { _id: new ObjectId(id) },
                {
                    $set: {
                        category,
                    },
                }
            );

            res.send(result);
        });
        //Get specific category by id
        app.get('/category_by_id/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };
            const category = await categoryCollection.findOne(query);
            res.send(category);
        })
        //Edit Category image
        app.patch('/category_image/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };
            const img = req.body.img;
            const updatedDoc = {
                $set: {
                    img: img
                }
            }
            const result = await categoryCollection.updateOne(query, updatedDoc);
            res.send(result)
        })
        // Edit Category
        app.patch('/edit_category/:id', async (req, res) => {
            const id = req.params.id;

            const query = { _id: new ObjectId(id) };

            const { name, img } = req.body;

            // Find the current category
            const oldCategory = await categoryCollection.findOne(query);

            // Check if another category already has this name
            const existingCategory = await categoryCollection.findOne({
                _id: { $ne: new ObjectId(id) },
                name: {
                    $regex: new RegExp(`^${name}$`, "i")
                }
            });

            if (existingCategory) {
                return res.status(400).send({
                    success: false,
                    message: "Category name already exists."
                });
            }

            // Update category
            const result = await categoryCollection.updateOne(
                query,
                {
                    $set: {
                        name,
                        img
                    }
                }
            );

            // Update all products if category name changed
            if (oldCategory.name !== name) {
                await productCollection.updateMany(
                    { category: oldCategory.name },
                    {
                        $set: {
                            category: name
                        }
                    }
                );
            }

            res.send({
                success: true,
                result
            });
        });
        // Add Category
        app.post('/categories', async (req, res) => {
            const newCategory = req.body;

            // Check if category already exists (case-insensitive)
            const existingCategory = await categoryCollection.findOne({
                name: {
                    $regex: new RegExp(`^${newCategory.name}$`, "i")
                }
            });

            if (existingCategory) {
                return res.status(400).send({
                    success: false,
                    message: "Category already exists."
                });
            }

            const result = await categoryCollection.insertOne(newCategory);

            res.send({
                success: true,
                result
            });
        });
        //Delete Category
        app.delete('/category-delete/:id', async (req, res) => {
            const id = req.params.id;

            const query = { _id: new ObjectId(id) };

            // Find category
            const category = await categoryCollection.findOne(query);

            if (!category) {
                return res.status(404).send({
                    success: false,
                    message: "Category not found."
                });
            }

            // Check how many products belong to this category
            const productCount = await productCollection.countDocuments({
                category: category.name
            });

            // Don't allow delete if products exist
            if (productCount > 0) {
                return res.status(400).send({
                    success: false,
                    message: `This category contains ${productCount} product(s). Please move those products first.`
                });
            }

            // Delete category
            const result = await categoryCollection.deleteOne(query);

            res.send({
                success: true,
                result
            });
        });


        //Get all Special Categories
        app.get('/special_categories', async (req, res) => {
            const specialCategories = await SpecialCategoryCollection.find().toArray();
            res.send(specialCategories);
        })
        //Add Special Category
        app.post('/special_categories', async (req, res) => {
            const newSpecialCategory = req.body;
            const result = await SpecialCategoryCollection.insertOne(newSpecialCategory);
            res.send(result);
        })
        //Get specific Special category
        app.get('/special_category/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };
            const category = await SpecialCategoryCollection.findOne(query);
            res.send(category);
        })
        // DELETE Special Category
        app.delete('/special_category_delete/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };

            try {
                const result = await SpecialCategoryCollection.deleteOne(query);
                if (result.deletedCount === 1) {
                    res.send({ success: true, message: "Category deleted successfully" });
                } else {
                    res.status(404).send({ success: false, message: "Category not found" });
                }
            } catch (error) {
                console.error(error);
                res.status(500).send({ success: false, message: "Internal server error" });
            }
        });
        // Update Special Category - Add Product
        app.patch('/special_category/:id/add-product', async (req, res) => {
            const id = req.params.id;
            const product = req.body; // product object from frontend
            const filter = { _id: new ObjectId(id) };
            const updateDoc = {
                $push: { products: product }
            };
            const result = await SpecialCategoryCollection.updateOne(filter, updateDoc);
            res.send(result);
        });
        // Update Special Category Timer
        app.patch('/special_category/:id/update-timer', async (req, res) => {
            const id = req.params.id;
            const { startTime, endTime } = req.body;
            const filter = { _id: new ObjectId(id) };
            const updateDoc = {
                $set: { startTime, endTime }
            };
            const result = await SpecialCategoryCollection.updateOne(filter, updateDoc);
            res.send(result);
        });
        // Remove product from Special Category
        app.patch('/special_category/:id/remove-product', async (req, res) => {
            const id = req.params.id;
            const productId = req.body._id; // frontend will send product._id
            const filter = { _id: new ObjectId(id) };
            const updateDoc = {
                $pull: { products: { _id: productId } }
            };
            const result = await SpecialCategoryCollection.updateOne(filter, updateDoc);
            res.send(result);
        });


        //Get all Iconic Categories
        app.get('/iconic_categories', async (req, res) => {
            const iconic_categories = await IconicCategoryCollection.find().toArray();
            res.send(iconic_categories);
        })
        //Get specific Iconic category
        app.get('/iconic_category/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };
            const category = await IconicCategoryCollection.findOne(query);
            res.send(category);
        })
        //Add Iconic Category
        app.post('/iconic_categories', async (req, res) => {
            const newIconicCategory = req.body;
            const result = await IconicCategoryCollection.insertOne(newIconicCategory);
            res.send(result);
        })
        // DELETE Iconic Category
        app.delete('/iconic_category_delete/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };

            try {
                const result = await IconicCategoryCollection.deleteOne(query);
                if (result.deletedCount === 1) {
                    res.send({ success: true, message: "Category deleted successfully" });
                } else {
                    res.status(404).send({ success: false, message: "Category not found" });
                }
            } catch (error) {
                console.error(error);
                res.status(500).send({ success: false, message: "Internal server error" });
            }
        });
        // Update Iconic Category - Add Product
        app.patch('/iconic_category/:id/add-product', async (req, res) => {
            const id = req.params.id;
            const product = req.body; // product object from frontend
            const filter = { _id: new ObjectId(id) };
            const updateDoc = {
                $push: { products: product }
            };
            const result = await IconicCategoryCollection.updateOne(filter, updateDoc);
            res.send(result);
        });
        // Remove product from Iconic Category
        app.patch('/iconic_category/:id/remove-product', async (req, res) => {
            const id = req.params.id;
            const productId = req.body._id; // frontend will send product._id
            const filter = { _id: new ObjectId(id) };
            const updateDoc = {
                $pull: { products: { _id: productId } }
            };
            const result = await IconicCategoryCollection.updateOne(filter, updateDoc);
            res.send(result);
        });


        //Get all Banner Images 
        app.get('/banner', async (req, res) => {
            const banner = await bannerCollection.find().toArray();
            res.send(banner);
        })
        // Post all banner images
        app.post('/banner', async (req, res) => {
            const newData = req.body;

            try {
                await bannerCollection.deleteMany({}); // delete old banners

                let inserted = { acknowledged: true, insertedCount: 0 };

                if (newData && newData.length > 0) {
                    inserted = await bannerCollection.insertMany(newData); // only insert if non-empty
                }

                res.send({ message: "Banner collection replaced", result: inserted });
            } catch (err) {
                console.error("Error replacing banner collection:", err);
                res.status(500).send({ error: "Internal server error" });
            }
        });

        // Get all Divisions 
        app.get("/divisions", async (req, res) => {
            const response = await fetch("https://bdapis.vercel.app/geo/v2.0/divisions");
            const data = await response.json();
            res.send(data);
        });
        // Get all districts according to division
        app.get("/districts/:divisionId", async (req, res) => {
            try {
                const { divisionId } = req.params;

                const response = await fetch(
                    `https://bdapis.vercel.app/geo/v2.0/districts/${divisionId}`
                );

                const data = await response.json();

                res.send(data);
            } catch (error) {
                res.status(500).send({
                    message: "Failed to fetch districts",
                    error: error.message
                });
            }
        });
        // Get all upazilas according to districts
        app.get("/upazilas/:districtId", async (req, res) => {
            try {
                const { districtId } = req.params;

                const response = await fetch(
                    `https://bdapis.vercel.app/geo/v2.0/upazilas/${districtId}`
                );

                const data = await response.json();

                res.send(data);
            } catch (error) {
                res.status(500).send({
                    message: "Failed to fetch uupazilas",
                    error: error.message,
                });
            }
        });


        //Get all Orders with pagination
        app.get('/orders', async (req, res) => {
            const page = parseInt(req.query.page) || 1;
            const limit = parseInt(req.query.limit) || 20;

            const skip = (page - 1) * limit;

            const orders = await orderCollection
                .find()
                .sort({ _id: -1 })
                .skip(skip)
                .limit(limit)
                .toArray();

            const totalOrders = await orderCollection.countDocuments();

            res.send({
                orders,
                totalOrders
            });
        });
        //Get all orders with Pagination by date
        app.get('/orders_paginated', async (req, res) => {
            const page = parseInt(req.query.page) || 1;
            const limit = parseInt(req.query.limit) || 20;
            const date = req.query.date;

            const skip = (page - 1) * limit;

            const query = { date: date };

            const orders = await orderCollection
                .find(query)
                .skip(skip)
                .limit(limit)
                .toArray();

            const totalOrders = await orderCollection.countDocuments(query);

            res.send({
                orders,
                totalOrders
            });
        });
        //Get Orders by customer email
        app.get('/order/:email', async (req, res) => {
            const email = req.params.email;
            const query = { email: email };
            const orders = await orderCollection.find(query).toArray();
            res.send(orders);
        })
        // Get orders by customer phone
        app.get('/order_by_phone/:phone', async (req, res) => {
            const phone = req.params.phone;

            const query = {
                phone: { $regex: phone, $options: "i" }
            };

            const orders = await orderCollection
                .find(query)
                .limit(10)
                .toArray();

            res.send(orders);
        });
        //Post an order
        app.post('/orders', async (req, res) => {
            try {
                const newOrder = req.body;

                // Get latest order
                const lastOrder = await orderCollection
                    .find()
                    .sort({ orderID: -1 })
                    .limit(1)
                    .toArray();

                // First order starts from 100001
                let orderID = 100001;

                if (lastOrder.length > 0) {
                    orderID = lastOrder[0].orderID + 1;
                }

                newOrder.orderID = orderID;

                // Create order steps
                newOrder.orderSteps = [
                    {
                        time: `${newOrder.date}\n${newOrder.time}`,
                        title: "Order Placed",
                        description: `Your order is successfully placed. Order ID ${orderID}`
                    },
                    {
                        time: `${newOrder.date}\n${newOrder.time}`,
                        title: "Processing",
                        description: "We have received your order. Our team will confirm shortly."
                    }
                ];

                const result = await orderCollection.insertOne(newOrder);

                res.send({
                    acknowledged: result.acknowledged,
                    orderID
                });

            } catch (error) {
                res.status(500).send({
                    acknowledged: false,
                    message: "Failed to place order."
                });
            }
        });
        // app.delete('/order-delete/:id', async (req, res) => {
        //     const id = req.params.id;
        //     const query = { _id: new ObjectId(id) };
        //     const result = await orderCollection.deleteOne(query);
        //     res.send(result);

        // })
        //Edit Order State
        app.patch('/order_state/:id', async (req, res) => {
            const id = req.params.id;
            const { state, steps } = req.body;
            const query = { _id: new ObjectId(id) };
            const updatedDoc = {
                $set: { status: state },
                $push: { orderSteps: { $each: steps } }
            }
            const result = await orderCollection.updateOne(query, updatedDoc);
            res.send(result)
        })


        //Get all coupons
        app.get('/coupons', async (req, res) => {
            const coupons = await couponCollection.find().toArray();
            res.send(coupons);
        })
        //Post a coupon
        app.post('/coupon', async (req, res) => {
            const newCoupon = req.body;
            const result = await couponCollection.insertOne(newCoupon);
            res.send(result);
        })
        //Delete Coupon
        app.delete('/coupon/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };
            const result = await couponCollection.deleteOne(query);
            res.send(result);

        })




        //Get all Customers
        app.get('/customers', async (req, res) => {
            const customers = await customerCollection.find().toArray();
            res.send(customers);
        })
        // Post a customer by email
        app.put('/customers/:email', async (req, res) => {
            const email = req.params.email;
            const newCustomer = req.body;
            const filter = { email: email };
            const options = { upsert: true };
            const updateDoc = {
                $set: newCustomer,
            };
            const result = await customerCollection.updateOne(filter, updateDoc, options);
            res.send(result);
        })
        // Post a customer by phone
        app.put('/customers/:phone', async (req, res) => {
            const phone = req.params.phone;
            const newCustomer = req.body;
            const filter = { phone: phone };
            const options = { upsert: true };
            const updateDoc = {
                $set: newCustomer,
            };
            const result = await customerCollection.updateOne(filter, updateDoc, options);
            res.send(result);
        })
        app.delete('/customer-delete/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };
            const result = await customerCollection.deleteOne(query);
            res.send(result);

        })
        //Update Customer Mobile
        app.patch('/customer-mobile/:email', async (req, res) => {
            const email = req.params.email;
            const phone = req.body.phone;
            const query = { email: email };
            const updatedDoc = {
                $set: {
                    phone: phone
                }
            }
            const result = await customerCollection.updateOne(query, updatedDoc);
            res.send(result)
        })
        //Update Customer Address
        app.patch('/customer-address/:email', async (req, res) => {
            const email = req.params.email;
            const address = req.body.address;
            const query = { email: email };
            const updatedDoc = {
                $set: {
                    address: address
                }
            }
            const result = await customerCollection.updateOne(query, updatedDoc);
            res.send(result)
        })

        // Total Sales
        app.get('/api/sales/total', async (req, res) => {
            try {
                const result = await orderCollection.aggregate([
                    {
                        $match: { status: "delivered" }
                    },
                    {
                        $group: {
                            _id: null,
                            totalSales: { $sum: "$total" },
                            totalOrders: { $sum: 1 }
                        }
                    }
                ]).toArray();

                res.send(result[0] || { totalSales: 0, totalOrders: 0 });
            } catch (err) {
                console.error("Error in /api/sales/total:", err);
                res.status(500).send({ message: "Internal error", error: err });
            }
        });

        // Monthly Sales Summary
        app.get('/api/sales/monthly-summary', async (req, res) => {
            try {
                const result = await orderCollection.aggregate([
                    {
                        $match: {
                            status: "delivered" // Optional filter by order status
                        }
                    },
                    {
                        $group: {
                            _id: {
                                $dateToString: { format: "%Y-%m", date: { $toDate: "$date" } }
                            },
                            totalSales: { $sum: "$total" },
                            count: { $sum: 1 }
                        }
                    },
                    {
                        $sort: { _id: 1 }
                    }
                ]).toArray();

                res.send(result);
            } catch (error) {
                console.error("Monthly summary error:", error);
                res.status(500).send({ message: "Internal Server Error", error });
            }
        });

        // Last month daily Sales
        app.get('/api/sales/last-month', async (req, res) => {
            try {
                const now = new Date();
                const firstDayLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
                const lastDayLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);

                const result = await orderCollection.aggregate([
                    {
                        $match: {
                            status: "delivered",
                            $expr: {
                                $and: [
                                    { $gte: [{ $toDate: "$date" }, firstDayLastMonth] },
                                    { $lte: [{ $toDate: "$date" }, lastDayLastMonth] }
                                ]
                            }
                        }
                    },
                    {
                        $group: {
                            _id: {
                                $dateToString: { format: "%d-%b", date: { $toDate: "$date" } }
                            },
                            totalSales: { $sum: "$total" },
                            count: { $sum: 1 }
                        }
                    },
                    {
                        $sort: { _id: 1 }
                    }
                ]).toArray();

                res.send(result);
            } catch (error) {
                console.error("Error in /api/sales/last-month:", error);
                res.status(500).send({ message: "Internal Server Error", error });
            }
        });

        // This month daily sales
        app.get('/api/sales/this-month', async (req, res) => {
            try {
                const now = new Date();
                const firstDayThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
                const lastDayThisMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

                const result = await orderCollection.aggregate([
                    {
                        $match: {
                            status: "delivered",
                            $expr: {
                                $and: [
                                    { $gte: [{ $toDate: "$date" }, firstDayThisMonth] },
                                    { $lte: [{ $toDate: "$date" }, lastDayThisMonth] }
                                ]
                            }
                        }
                    },
                    {
                        $group: {
                            _id: {
                                $dateToString: { format: "%d-%b", date: { $toDate: "$date" } }
                            },
                            totalSales: { $sum: "$total" },
                            count: { $sum: 1 }
                        }
                    },
                    { $sort: { _id: 1 } }
                ]).toArray();

                res.send(result);
            } catch (error) {
                console.error("Error in /api/sales/this-month:", error);
                res.status(500).send({ message: "Internal Server Error", error });
            }
        });

        // Last 7 days Daily Sales
        app.get('/api/sales/last-7-days', async (req, res) => {
            try {
                const now = new Date();
                const sevenDaysAgo = new Date(now);
                sevenDaysAgo.setDate(now.getDate() - 6); // last 7 days including today

                const result = await orderCollection.aggregate([
                    {
                        $addFields: {
                            convertedDate: {
                                $dateFromString: {
                                    dateString: "$date",
                                    onError: null,
                                    onNull: null
                                }
                            }
                        }
                    },
                    {
                        $match: {
                            status: "delivered",
                            convertedDate: { $ne: null, $gte: sevenDaysAgo, $lte: now }
                        }
                    },
                    {
                        $group: {
                            _id: {
                                $dateToString: { format: "%d-%b", date: "$convertedDate" }
                            },
                            totalSales: { $sum: "$total" },
                            count: { $sum: 1 }
                        }
                    },
                    {
                        $sort: { _id: 1 }
                    }
                ]).toArray();

                res.send(result);
            } catch (err) {
                console.error("Error in /api/sales/last-7-days:", err);
                res.status(500).send({ message: "Internal error", error: err });
            }
        });

        // Today Sales
        app.get('/api/sales/today', async (req, res) => {
            try {
                const now = new Date();
                const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
                const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

                const result = await orderCollection.aggregate([
                    {
                        $addFields: {
                            convertedDate: {
                                $dateFromString: {
                                    dateString: "$date",
                                    onError: null,
                                    onNull: null
                                }
                            }
                        }
                    },
                    {
                        $match: {
                            status: "delivered",
                            convertedDate: {
                                $ne: null,
                                $gte: startOfDay,
                                $lte: endOfDay
                            }
                        }
                    },
                    {
                        $group: {
                            _id: null,
                            totalSales: { $sum: "$total" },
                            count: { $sum: 1 }
                        }
                    }
                ]).toArray();

                res.send(result[0] || { totalSales: 0, count: 0 });
            } catch (err) {
                console.error("Error in /api/sales/today:", err);
                res.status(500).send({ message: "Internal error", error: err });
            }
        });



        //Admin Login
        app.get('/admin/:email', async (req, res) => {
            const email = req.params.email;
            const user = await customerCollection.findOne({ email: email });
            const isAdmin = user?.role === 'admin';
            res.send({ admin: isAdmin })
        })


    }
    finally {

    }
}
run().catch(console.dir);



app.get('/', (req, res) => {
    res.send('Welcome to the Home page of ClickPick')
});



app.listen(port, () => {
    console.log('port is running')
})

