const express = require('express');
const cors = require('cors');
require('dotenv').config();
// const jwt = require('jsonwebtoken');
// const cookieParser = require('cookie-parser'); 
const stripe = require('stripe')(process.env.PAYMENT_GATEWAY_KEY);

const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
//   const stripe = require('stripe')(process.env.PAYMENT_GATEWAY_KEY);
const app = express();
const port = process.env.PORT || 3000;
// middleware
// app.use(cookieParser());
app.use(express.json());
app.use(cors());


//user Tour-zone-or-visited

// pass  2gk2cGadlRmOoNxj    2gk2cGadlRmOoNxj


// const { MongoClient, ServerApiVersion } = require('mongodb');

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@jobportal.22lev66.mongodb.net/?retryWrites=true&w=majority&appName=jobportal`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
    }
});

async function run() {
    try {
        // Connect the client to the server	(optional starting in v4.7)
        await client.connect();


        const db = client.db('tourZoneDB'); // database name
        const usersCollection = db.collection('users');
        const packagesCollection = db.collection('packages');
        const bookingCollection = db.collection("booking");
        const storiesCollection = db.collection('stories');
        const tourguideCollection = db.collection('tourGuides');
        const paymentsCollection = db.collection('payments');

        // ,,,,,,,,,,,,,,,,,,,,,,,verify

        const verifylocal = async (req, res, next) => {
            const authHeader = req.headers.authorization;
            if (!authHeader) {
                return res.status(401).send({ message: 'unauthorized access' })
            }
            const token = authHeader.split(' ')[1];
            if (!token) {
                return res.status(401).send({ message: 'unauthorized access' })
            }

            // verify the token
            try {
                const decoded = await admin.auth().verifyIdToken(token);
                req.decoded = decoded;
                next();
            }
            catch (error) {
                return res.status(403).send({ message: 'forbidden access' })
            }
        }

        // admin verfy .....
        const verifyAdmin = async (req, res, next) => {
            const email = req.decoded.email;
            const query = { email }
            const user = await usersCollection.findOne(query);
            if (!user || user.role !== 'admin') {
                return res.status(403).send({ message: 'forbidden access' })
            }
            next();
        }

        const verifytourGuide = async (req, res, next) => {
            const email = req.decoded.email;
            const query = { email }
            const user = await usersCollection.findOne(query);
            if (!user || user.role !== 'tourGuide') {
                return res.status(403).send({ message: 'forbidden access' })
            }
            next();
        }

        //  user search ..........

        app.get("/users/search", async (req, res) => {
            const emailQuery = req.query.email;
            if (!emailQuery) {
                return res.status(400).send({ message: "Missing email query" });
            }

            const regex = new RegExp(emailQuery, "i"); // case-insensitive partial match

            try {
                const users = await usersCollection
                    .find({ email: { $regex: regex } })
                    // .project({ email: 1, createdAt: 1, role: 1 })
                    .limit(10)
                    .toArray();
                res.send(users);
            } catch (error) {
                console.error("Error searching users", error);
                res.status(500).send({ message: "Error searching users" });
            }
        });


        // get 6 rendom tourGuide ........
        app.get("/users/random", async (req, res) => {
            try {
                const cursor = await usersCollection.aggregate([
                    { $match: { role: "tourGuide" } },
                    { $sample: { size: 6 } }
                ]);
                const guides = await cursor.toArray();
                res.send(guides);
            } catch (error) {
                console.error("Error fetching random tour guides:", error);
                res.status(500).json({ message: "Failed to fetch tour guides", error });
            }
        });

        //   all user getttt ...ing by email

        // app.get('/users', async (req, res) => {
        //     try {
        //         const { email } = req.query;
        //         let query = {}
        //         if (email) {
        //             query = { email: email }
        //         }


        //         const options = {
        //             sort: { createdAt: -1 }, // Newest first
        //         };

        //         console.log('users query', req.query, query)

        //         const parcels = await usersCollection.find(query, options).toArray();
        //         res.send(parcels);
        //     } catch (error) {
        //         console.error('Error fetching packeges:', error);
        //         res.status(500).send({ message: 'Failed to get packages' });
        //     }
        // });



        // ..................get all user ,role ,email

        app.get("/users", async (req, res) => {
            const { email, role } = req.query;

            const query = {
                ...(role ? { role: { $in: ["tourist", "tourGuide"], $eq: role } } : {}),
                ...(email ? { email } : {}),
            };

            try {
                const result = await usersCollection.find(query).sort({ createdAt: -1 }).toArray();
                res.send(result);
            } catch (error) {
                res.status(500).json({ error: "Failed to fetch stories" });
            }
        });

        // role count ,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,

        app.get('/users/roleCount', async (req, res) => {
            const pipeline = [
                {
                    $group: {
                        _id: '$role',
                        count: {
                            $sum: 1
                        }
                    }
                },
                {
                    $project: {
                        role: '$_id',
                        count: 1,
                        _id: 0
                    }
                }
            ];

            const result = await usersCollection.aggregate(pipeline).toArray();
            res.send(result);
        })


        // ,,,,,,,,,,,,,,,,,,,,,,,,


        app.get('/users/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };
            const result = await usersCollection.findOne(query);
            res.send(result);
        });


        // GET: Get user role by email,,,,,,,,,,,,

        app.get('/users/:email/role', async (req, res) => {
            try {
                const email = req.params.email;

                if (!email) {
                    return res.status(400).send({ message: 'Email is required' });
                }

                const user = await usersCollection.findOne({ email });

                if (!user) {
                    return res.status(404).send({ message: 'User not found' });
                }

                res.send({ role: user.role || 'tourist' });
            } catch (error) {
                console.error('Error getting user role:', error);
                res.status(500).send({ message: 'Failed to get role' });
            }
        });






        //  create user collection ......

        app.post('/users', async (req, res) => {
            const email = req.body.email;
            const userExists = await usersCollection.findOne({ email })
            if (userExists) {
                // update last log in
                return res.status(200).send({ message: 'User already exists', inserted: false });
            }
            const user = req.body;
            const result = await usersCollection.insertOne(user);
            res.send(result);
        })

        //    upded user collection ....... verifyFBToken, verifyAdmin,

        app.patch("/users/:id/role", async (req, res) => {
            const { id } = req.params;
            const { role } = req.body;

            if (!["admin", "tourist"].includes(role)) {
                return res.status(400).send({ message: "Invalid role" });
            }

            try {
                const result = await usersCollection.updateOne(
                    { _id: new ObjectId(id) },
                    { $set: { role } }
                );
                res.send({ message: `User role updated to ${role}`, result });
            } catch (error) {
                console.error("Error updating user role", error);
                res.status(500).send({ message: "Failed to update user role" });
            }
        });




        // profile updeded by id...put..


        app.patch('/users/:id', async (req, res) => {
            const id = req.params.id;

            const filter = { _id: new ObjectId(id) };
            const update = req.body;

            const updatedDoc = {
                $set: {
                    // update
                    name: update.name,
                    photo: update.photo,
                    phone: update.phone,
                    location: update.location,
                    about: update.about,
                    languages: update.languages,

                    experience: update.experience,
                    rating: update.rating,
                    specialty: update.specialty,
                    availability: update.availability,

                    bio: update.bio




                }
            };
            const result = await usersCollection.updateOne(filter, updatedDoc);
            res.send(result);
        })






        // GET: All parcels OR packages by user (created_by), sorted by latest
        app.get('/packages', async (req, res) => {
            try {
                const { email, payment_status, delivery_status } = req.query;
                let query = {}
                if (email) {
                    query = { created_by: email }
                }

                if (payment_status) {
                    query.payment_status = payment_status
                }

                if (delivery_status) {
                    query.delivery_status = delivery_status
                }

                const options = {
                    sort: { createdAt: -1 }, // Newest first
                };

                console.log('packages query', req.query, query)

                const parcels = await packagesCollection.find(query, options).toArray();
                res.send(parcels);
            } catch (error) {
                console.error('Error fetching packeges:', error);
                res.status(500).send({ message: 'Failed to get packages' });
            }
        })




        //    Get random data to packeges...........

        app.get("/packages/random", async (req, res) => {
            try {
                const randomPackages = await packagesCollection.aggregate([{ $sample: { size: 3 } }]).toArray();
                res.send(randomPackages);
            } catch (error) {
                console.error("Error fetching random packages:", error);
                res.status(500).json({ message: "Failed to fetch random packages", error });
            }
        });

        app.get('/packagesCount', async (req, res) => {
            const count = await packagesCollection.estimatedDocumentCount();
            res.send({ count });
        })


        app.get('/packages/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };
            const result = await packagesCollection.findOne(query);
            res.send(result);
        });

        //  create /packages collection ......

        app.post('/packages', async (req, res) => {

            // const email = req.body.email;
            // const userExists = await usersCollection.findOne({ email })
            // if (userExists) {
            //     // update last log in
            //     return res.status(200).send({ message: 'User already exists', inserted: false });
            // }
            const user = req.body;
            const result = await packagesCollection.insertOne(user);
            res.send(result);
        })

        //  alll.....tourGuides....here ...

        // app.get('/booking', async (req, res) => {
        //   const email = req.query.email;
        //   const page = parseInt(req.query.page);
        // const size = parseInt(req.query.size);

        //   console.log(req.query)

        //   try {
        //     const bookings = await bookingCollection.find({   $or: [
        //           { touristEmail: email },
        //           { tourGuideEmail: email },
        //         ],  }).skip(page * size) .limit(size).toArray();
        //     res.send(bookings);
        //   } catch (error) {
        //     console.error('Error fetching bookings:', error);
        //     res.status(500).send({ message: 'Server error' });
        //   }
        // });



        // verifyFBToken, verifyAdmin,........

        app.get("/tourGuides/pending", async (req, res) => {

            const page = parseInt(req.query.page);
            const size = parseInt(req.query.size);

            try {
                const pendingtourGuides = await tourguideCollection
                    .find({ status: "pending" }).skip(page * size).limit(size)
                    .toArray();

                res.send(pendingtourGuides);
            } catch (error) {
                console.error("Failed to load pending tourGuides:", error);
                res.status(500).send({ message: "Failed to load pending tourGuides" });
            }
        });


        app.get('/tourGuides/pendingCount', async (req, res) => {
            const email = req.query.email;
            const count = await tourguideCollection.countDocuments({ status: "pending" });
            res.send({ count });
        })

        // post....tourGuides.....create..new...

        app.post('/tourGuides', async (req, res) => {
            const newfree = req.body;
            //   
            const result = await tourguideCollection.insertOne(newfree);
            res.send(result);
        });


        // ..................

        app.patch("/tourGuides/:id/status", async (req, res) => {
            const { id } = req.params;
            const { status, email } = req.body;
            const query = { _id: new ObjectId(id) }
            const updateDoc = {
                $set:
                {
                    status
                }
            }

            try {
                const result = await tourguideCollection.updateOne(
                    query, updateDoc

                );

                // update user role for accepting rider
                if (status === 'active') {
                    const userQuery = { email };
                    const userUpdateDoc = {
                        $set: {
                            role: 'tourGuide'
                        }
                    };
                    const roleResult = await usersCollection.updateOne(userQuery, userUpdateDoc)
                    console.log(roleResult.modifiedCount)
                }

                res.send(result);
            } catch (err) {
                res.status(500).send({ message: "Failed to update rider status" });
            }
        });




        // GET /api/stories?email=abc@example.com&role=tourguide

        // http://localhost:3000/stories?role=tourist

        app.get("/stories", async (req, res) => {
            const { email, role } = req.query;

            const query = {
                ...(role ? { role: { $in: ["tourist", "tourGuide"], $eq: role } } : {}),
                ...(email ? { email } : {}),
            };

            try {
                const result = await storiesCollection.find(query).sort({ createdAt: -1 }).toArray();
                res.send(result);
            } catch (error) {
                res.status(500).json({ error: "Failed to fetch stories" });
            }
        });



        //    Get random data to stoires...........

        app.get("/stories/random", async (req, res) => {
            try {
                const randomPackages = await storiesCollection.aggregate([{ $sample: { size: 4 } }]).toArray();
                res.send(randomPackages);
            } catch (error) {
                console.error("Error fetching random packages:", error);
                res.status(500).json({ message: "Failed to fetch random packages", error });
            }
        });

        //  create ....new ..sotory...

        app.post('/stories', async (req, res) => {


            const user = req.body;
            const result = await storiesCollection.insertOne(user);
            res.send(result);
        })

        // ................

        app.patch('/stories/:id', async (req, res) => {
            const id = req.params.id;

            const filter = { _id: new ObjectId(id) };

            const { stories } = req.body;

            const result = await storiesCollection.updateOne(
                { _id: new ObjectId(id) },
                { $set: { stories } } // ✅ update only stories
            );


            //     const result = await storiesCollection.updateOne(filter, updatedDoc);
            res.send(result);
        })


        // ................
        app.delete('/stories/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };
            const result = await storiesCollection.deleteOne(query);
            res.send(result);
        });
        // ..............................booking


        app.post('/booking', async (req, res) => {


            const user = req.body;
            const result = await bookingCollection.insertOne(user);
            res.send(result);
        })
        // .........................

        //  app.get("/booking", async (req, res) => {
        //             const { email, role } = req.query;

        //             const query = {
        //                 ...(role ? { role: { $in: ["tourist", "tourGuide"], $eq: role } } : {}),
        //                 ...(touristEmail ? { email } : {}),
        //             };

        //             try {
        //                 const result = await bookingCollection.find(query).sort({ createdAt: -1 }).toArray();
        //                 res.send(result);
        //             } catch (error) {
        //                 res.status(500).json({ error: "Failed to fetch stories" });
        //             }
        //         });

        app.get('/booking', async (req, res) => {
            const email = req.query.email;
            const page = parseInt(req.query.page);
            const size = parseInt(req.query.size);

            console.log(req.query)

            try {
                const bookings = await bookingCollection.find({
                    $or: [
                        { touristEmail: email },
                        { tourGuideEmail: email },
                    ],
                }).skip(page * size).limit(size).toArray();
                res.send(bookings);
            } catch (error) {
                console.error('Error fetching bookings:', error);
                res.status(500).send({ message: 'Server error' });
            }
        });


        app.get('/bookingCount', async (req, res) => {
            const email = req.query.email;
            const count = await bookingCollection.countDocuments({
                $or: [
                    { touristEmail: email },
                    { tourGuideEmail: email },
                ],
            });
            res.send({ count });
        })



        // app.get("/booking/:email", async (req, res) => {
        //   try {
        //     const email = req.params.email;

        //     const result = await bookingCollection
        //       .find({
        // $or: [
        //   { touristEmail: email },
        //   { tourGuideEmail: email },
        // ],
        //       })
        //       .toArray();

        //     res.send(result);
        //   } catch (error) {
        //     console.error("Failed to fetch bookings:", error);
        //     res.status(500).send({ error: "Internal Server Error" });
        //   }
        // });





        app.get('/booking/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };
            const result = await bookingCollection.findOne(query);
            res.send(result);
        });




        app.patch("/booking/:id", async (req, res) => {
            const { id } = req.params;
            const { status } = req.body;
            const query = { _id: new ObjectId(id) }
            const updateDoc = {
                $set:
                {
                    status
                }
            }

            try {
                const result = await bookingCollection.updateOne(
                    query, updateDoc

                );

                // update user role for accepting rider
                // if (status === 'active') {
                //     const userQuery = { email };
                //     const userUpdateDoc = {
                //         $set: {
                //             role: 'tourGuide'
                //         }
                //     };
                //     const roleResult = await usersCollection.updateOne(userQuery, userUpdateDoc)
                //     console.log(roleResult.modifiedCount)
                // }

                res.send(result);
            } catch (err) {
                res.status(500).send({ message: "Failed to update rider status" });
            }
        });


        // .........................

        app.get('/payments', async (req, res) => {

            try {
                const userEmail = req.query.email;
                // console.log('decocded', req.decoded)
                // if (req.decoded.email !== userEmail) {
                //     return res.status(403).send({ message: 'forbidden access' })
                // }

                const query = userEmail ? { email: userEmail } : {};
                const options = { sort: { paid_at: -1 } }; // Latest first

                const payments = await paymentsCollection.find(query, options).toArray();
                res.send(payments);
            } catch (error) {
                console.error('Error fetching payment history:', error);
                res.status(500).send({ message: 'Failed to get payments' });
            }
        });


        app.get('/payments/total', async (req, res) => {
            try {
                const result = await paymentsCollection.aggregate([
                    {
                        $group: {
                            _id: null,
                            totalAmount: {
                                $sum: { $toDouble: "$amount" }
                            }
                        }
                    }
                ]).toArray();

                const total = result[0]?.totalAmount || 0;
                res.send({ total });
            } catch (error) {
                console.error("Error calculating total payment:", error);
                res.status(500).send({ error: "Failed to calculate total amount" });
            }
        });



        // POST: Record payment and update parcel status
        app.post('/payments', async (req, res) => {
            try {
                const { parcelId, email, amount, paymentMethod, transactionId } = req.body;

                // 1. Update parcel's payment_status
                const updateResult = await bookingCollection.updateOne(
                    { _id: new ObjectId(parcelId) },
                    {
                        $set: {
                            status: 'in Review'
                        }
                    }
                );

                if (updateResult.modifiedCount === 0) {
                    return res.status(404).send({ message: 'Parcel not found or already paid' });
                }

                // 2. Insert payment record
                const paymentDoc = {
                    parcelId,
                    email,
                    amount,
                    paymentMethod,
                    transactionId,
                    paid_at_string: new Date().toISOString(),
                    paid_at: new Date(),
                };

                const paymentResult = await paymentsCollection.insertOne(paymentDoc);

                res.status(201).send({
                    message: 'Payment recorded and parcel marked as paid',
                    insertedId: paymentResult.insertedId,
                });

            } catch (error) {
                console.error('Payment processing failed:', error);
                res.status(500).send({ message: 'Failed to record payment' });
            }
        });


        // ,,,,,,,,,,,,,,,,,,,,,,,,,,,

        app.post('/create-payment-intent', async (req, res) => {
            const amountInCents = req.body.amountInCents
            try {
                const paymentIntent = await stripe.paymentIntents.create({
                    amount: amountInCents, // Amount in cents
                    currency: 'usd',
                    payment_method_types: ['card'],
                });

                res.json({ clientSecret: paymentIntent.client_secret });
            } catch (error) {
                console.log(error)
                res.status(500).json({ error: error.message });
            }
        });




        // DELETE a single story from a user's stories array
        // app.delete('/stories/:parentId', async (req, res) => {
        //   const { parentId, storyId } = req.params;

        //   try {
        //     const result = await storiesCollection.updateOne(
        //       { _id: new ObjectId(parentId) },
        //       { $pull: { stories: { _id: new ObjectId(storyId) } } }
        //     );

        //     if (result.modifiedCount > 0) {
        //       res.send({ success: true, message: "Story deleted successfully" });
        //     } else {
        //       res.status(404).send({ success: false, message: "Story not found" });
        //     }
        //   } catch (err) {
        //     res.status(500).send({ success: false, message: "Server error", error: err.message });
        //   }
        // });


        // DELETE a full document by ID
        // app.delete('/stories/:id', async (req, res) => {
        //   const { id } = req.params;
        //   try {
        //     const result = await storiesCollection.deleteOne({ _id: new ObjectId(id) });

        //    res.send(result)
        //   } catch (error) {
        //     res.status(500).send({ success: false, error: error.message });
        //   }
        // });



        app.delete('/stories/:id', async (req, res) => {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };
            const result = await storiesCollection.deleteOne(query);
            res.send(result);
        });


        // mark updeded by techer...put..


        // app.put('/assignmentmark/:id', async (req, res) => {
        //   const id = req.params.id;

        //   const filter = { _id: new ObjectId(id) };
        //   const update = req.body;

        //   const updatedDoc = {
        //     $set: {
        //       status: update.phendingvalue,
        //       obtainedmark: update.obtainedmark,
        //       techer: update.techer,
        //       date: update.date
        //     }
        //   };

        //   const result = await allAssignmets.updateOne(filter, updatedDoc);
        //   res.send(result);
        // });


        //  // deleate methhoed

        // app.delete('/assignmets/:id', async (req, res) => {
        //   const id = req.params.id;
        //   const query = { _id: new ObjectId(id) };
        //   const result = await publicAssignmets.deleteOne(query);
        //   res.send(result);
        // });





        // Send a ping to confirm a successful connection

        await client.db("admin").command({ ping: 1 });
        console.log("Pinged your deployment. You successfully connected to MongoDB!");
    } finally {
        // Ensures that the client will close when you finish/error
        // await client.close();
    }
}
run().catch(console.dir);



app.get('/', (req, res) => {
    res.send('Hello World with my assignments 12');
});

app.listen(port, () => {
    console.log(`Example app listening on port ${port}`);
});
