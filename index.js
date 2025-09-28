//next step in progress: implement friends list functionality
const express = require('express');
const app = express();
const path = require('path'); 
const config = require('./config.json');
const session = require('client-sessions');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
app.set('view engine', 'pug');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/assets', express.static(__dirname + '/assets'));

app.use(session({
    cookieName: "sessionCookie",
    secret: "skldfhsldikfhlzxlkdvnlx",
    duration: 30 * 60 * 1000,
    activeDuration: 10 * 60 * 1000,
    cookie: {
        ephemeral: true,
    }
}))


const Schema = mongoose.Schema;
const ObjectId = Schema.ObjectId;
let User = mongoose.model("User",new Schema({
    username: String,
    email: {type: String, unique: true},
    password: String,
}));

let Profile = mongoose.model("Profile", new Schema({
    username: String,
    email: {type: String, unique: true},
    firstname: String,
    lastname: String,
    sex: String,
    dob: Date,
    nationality: String,
    address: String,
    contact: Number,
    bio: String,
    friends: [String],
}));

const Post = mongoose.model("Post", new Schema({
    userEmail: String,
    username: String,
    uploadDate: Date,
    title: String,
    content: String,
    tags: [String],
    likes: [String], 
    dislikes: [String],
}))

url = `mongodb+srv://${config.user}:${config.password}@cluster0.${config.dbsecret}.mongodb.net/${config.dbname}?retryWrites=true&w=majority&appName=Cluster0`
mongoose.connect(url).then((dbres)=>{
    if(dbres) console.log("Database connected");
    else console.log("something went wrong");
}).catch((err)=>{
    if(err) console.log("Error:", err);
})

app.get('/',(req,res)=>{
    if(req.sessionCookie && req.sessionCookie.user){
        Profile.findOne({ email: req.sessionCookie.user.email })
            .then((profile) => {
                if (!profile) {
                    throw new Error('Profile not found');
                }
                profileData = profile;
                return Post.find({ user: { $ne: profileData._id } }).sort({ uploadDate: -1 }).limit(3);
            })
            .then((posts) => {
                res.render('dashboard', { profile: profileData, posts: posts });
            })
            .catch((err) => {
                console.error("Error fetching profile or posts:", err);
                res.redirect('/');
            });
    }else{
        res.render('home')
    }
})

app.get('/exploreblogs',(req,res)=>{
    Post.find({}).sort({ uploadDate: -1 }).limit(3).then((posts)=>{
        res.render('exploreblogs',{posts:posts});
    })
    
})

app.get('/about',(req,res)=>{
    res.render('about');
})

app.get('/contact',(req,res)=>{
    res.render('contact');
})

app.get('/login',(req,res)=>{
    res.render('login');
})

app.post('/login',(req,res)=>{
    User.findOne({email: req.body.email}).then((userRes)=>{
        if(!userRes) {
            return res.render('login', { errorMessage: 'User Does not Exist' });
        }else{
            if (bcrypt.compareSync(req.body.password ,userRes.password)){
                console.log('User Logged in Successfully:',userRes);
                req.sessionCookie.user = userRes;
                res.redirect('/dashboard');
            }else{
                return res.render('login', { errorMessage: 'Invalid email or password' });
            }
        }
    }).catch((err) => {
        console.log("Error:", err);
        res.render('login', { errorMessage: 'An error occurred. Please try again later.' });
    });
})

app.get('/register',(req,res)=>{
    res.render('register');
})

app.post('/register', (req,res)=>{
    const { username, email, password, confirmPassword,agree } = req.body;
    if (password !== confirmPassword){
        return res.render('register', {errorMessage: "Passwords don't match."});
    }

    if (!agree) {
        return res.render('register', { errorMessage: "You must agree to the Terms and Conditions." });
    }

    var hash = bcrypt.hashSync(password, bcrypt.genSaltSync(3));
    var user = new User({
        username: username,
        email: email,
        password: hash,
    })

    var profile = new Profile({
        username: username,
        email: email,
        firstname: '',
        lastname: '',
        sex: '',
        dob: null,
        nationality: null,
        address: '',
        contact: null,
        bio: '',
    })
    user.save().then((userRes)=>{
        console.log("User registered successfully", user);
        req.sessionCookie.user = userRes;
        return profile.save();
    }).then((profileRes)=>{
        console.log("Profile successfully created:",profileRes);
        res.redirect('/dashboard');
    })
    .catch((err)=>{
        let clientError = '';
        if(err.code === 11000){
            clientError = "User already exists";
        }else{
            clientError = "Something went wrong";
        }
        res.render('register',{errorMessage : clientError});
    })
})

app.get('/terms-and-conditions',(req,res)=>{
    res.render('tnc');
})

app.get('/dashboard', (req, res) => {
    if (req.sessionCookie && req.sessionCookie.user) {
        let profileData;
        Profile.findOne({ email: req.sessionCookie.user.email })
            .then((profile) => {
                if (!profile) {
                    throw new Error('Profile not found');
                }
                profileData = profile;
                return Post.find({ userEmail: { $ne: profileData.email } }).sort({ uploadDate: -1 }).limit(3);
            })
            .then((posts) => {
                res.render('dashboard', { profile: profileData, posts: posts });
            })
            .catch((err) => {
                console.error("Error fetching profile or posts:", err);
                res.redirect('/');
            });
    } else {
        res.redirect('/login');
    }
});



app.get('/edit', (req, res) => {
    if (req.sessionCookie && req.sessionCookie.user) {
        Profile.findOne({ email: req.sessionCookie.user.email }).then((profile) => {
            if (profile) { 
                res.render('profile', { profile: profile });
            } else {
                res.redirect('/');
            }
        }).catch((err) => {
            console.log("Error fetching profile:", err);
            res.redirect('/');
        });
    } else {
        res.redirect('/login');
    }
});

app.post('/edit', (req, res) => {
    if (req.sessionCookie && req.sessionCookie.user) {
        const updatedData = {
            firstname: req.body.firstname,
            lastname: req.body.lastname,
            sex: req.body.sex,  
            dob: req.body.dob,
            nationality: req.body.nationality,
            address: req.body.address,
            contact: req.body.contact,
            bio: req.body.bio
        };
        Profile.findOneAndUpdate(
            { email: req.sessionCookie.user.email }, 
            { $set: updatedData },                    
            { new: true }                           
        ).then((profile) => {
            if (profile) {
                res.redirect('/dashboard');
            } else {
                res.redirect('/');
            }
        }).catch((err) => {
            console.log("Error updating profile:", err);
            res.redirect('/'); 
        });
    } else {
        res.redirect('/login');
    }
});

app.get('/manage', (req, res) => {
    if (req.sessionCookie && req.sessionCookie.user) {
        Post.find({ username: req.sessionCookie.user.username })
            .then((postRes) => {
                if (!postRes || postRes.length === 0) {
                    console.log("No Posts found");
                    res.render('manage', { posts: [] });
                } else {
                    console.log("Posts by user", req.sessionCookie.user.username, ":", postRes);
                    res.render('manage', { posts: postRes }); 
                }
            })
            .catch((err) => {
                console.log("Error fetching posts", err);
                res.status(500).send('Error fetching posts');
            });
    } else {
        res.redirect('/login');
    }
});


app.get('/manage/new',(req,res)=>{
    if (!req.sessionCookie || !req.sessionCookie.user) {
        return res.status(403).send('You must be logged in to view posts');
    }
    res.render('create');
})

app.post('/manage/new',(req,res)=>{
    if(req.sessionCookie && req.sessionCookie.user){
        var post = new Post({
            username: req.sessionCookie.user.username,
            userEmail: req.sessionCookie.user.email,
            userId: req.sessionCookie.user._id,
            uploadDate: new Date(),
            title: req.body.title,
            content: req.body.content,
            tags: req.body.tags.split(',').map(tag => tag.trim()),
        });
        post.save().then(() => {
            console.log("Post created by user",post.username,"on",post.uploadDate,"Post:",post),
            res.redirect('/manage');
        }).catch(err => {
            console.error(err);
            res.status(500).send('Error creating post');
        });
    }
})

app.get('/posts/view/:id', (req, res) => {
    if (!req.sessionCookie || !req.sessionCookie.user) {
        return res.status(403).send('You must be logged in to view a post');
    }
    const postId = req.params.id;

    Post.findById(postId).then(post => {
        if (!post) {
            return res.status(404).send('Post not found');
        }
        res.render('viewselfpost', { post: post });
    }).catch(err => {
        console.error(err);
        res.status(500).send('Error fetching post');
    });
});

app.get('/posts/edit/:id', (req, res) => {
    if (!req.sessionCookie || !req.sessionCookie.user) {
        return res.status(403).send('You must be logged in to edit a post');
    }
    const postId = req.params.id; 
    Post.findById(postId).then((post)=>{
        if(!post){
            return res.status(404).send('Post not Found');
        }
        res.render('editpost',{post:post});
    }).catch(err=>{
        console.error(err);
        res.status(500).send('Error fetching post')
    })
});

app.post('/posts/edit/:id', (req, res) => {
    if (!req.sessionCookie || !req.sessionCookie.user) {
        return res.status(403).send('You must be logged in to edit a post');
    }
    const postId = req.params.id; 
    const updatedData = {
        title: req.body.title,
        content: req.body.content,
        tags: req.body.tags.split(',').map(tag => tag.trim())
    };
    console.log("Post ID:", postId);
    console.log("Updated Data:", updatedData);
    Post.findByIdAndUpdate( {_id: postId},{
        title:updatedData.title,
        content:updatedData.content,
        tags: updatedData.tags,
    }).then((updatedPost)=>{
        res.redirect(`/posts/view/${updatedPost._id}`)
    }).catch((err)=>{
        res.redirect('/manage');
    })
});

app.get('/posts/delete/:id', (req, res) => {
    const postId = req.params.id;
    if (!req.sessionCookie || !req.sessionCookie.user) {
        return res.status(403).send('You must be logged in to delete a post');
    }
    Post.findById(postId).then(post => {
        if (!post) {
            return res.status(404).send('Post not found');
        }
        if (post.username !== req.sessionCookie.user.username) {
            return res.status(403).send('You are not authorized to delete this post');
        }
        Post.findByIdAndDelete(postId).then(() => {
            console.log(`Post with ID ${postId} deleted by user ${req.sessionCookie.user.username}`);
            res.redirect('/manage');
        }).catch(err => {
            console.error(err);
            res.status(500).send('Error deleting post');
        });
    }).catch(err => {
        console.error(err);
        res.status(500).send('Error fetching post');
    });
});

app.get('/explore', (req, res) => {
    if (!req.sessionCookie || !req.sessionCookie.user) {
        return res.status(403).send('You must be logged in to see blogs');
    }
    if (req.sessionCookie && req.sessionCookie.user) {
        Post.find({ username: { $ne: req.sessionCookie.user.username } })  
            .then((postRes) => {
                if (postRes.length > 3) {
                    let blogs = postRes;
                    res.render('explore', { blogs: blogs });
                } else {
                    res.render('explore', { blogs: postRes });
                }
            })
            .catch((err) => {
                console.error(err);
                res.redirect('/dashboard'); 
            });
    } else {
        res.render('explore');
    }
});

app.get('/search/blogs',(req,res)=>{
    if (!req.sessionCookie || !req.sessionCookie.user) {
        return res.status(403).send('You must be logged in to see blogs');
    }
    if (req.sessionCookie && req.sessionCookie.user) {
        Post.find({ username: { $ne: req.sessionCookie.user.username }, tags:{$in :[req.query.query]} })  
            .then((postRes) => {
                console.log(postRes);
                res.render('explore', { blogs: postRes });
            })
            .catch((err) => {
                console.error(err);
                res.redirect('/dashboard'); 
            });
    } else {
        res.render('explore');
    }
})

app.get('/search/users',(req,res)=>{
    if (!req.sessionCookie || !req.sessionCookie.user) {
        return res.status(403).send('You must be logged in to see blogs');
    }
    if (req.sessionCookie && req.sessionCookie.user) {
        Post.find({ username: req.query.query, email:{$ne: [req.sessionCookie.user.email]} })  
            .then((postRes) => {
                console.log(postRes);
                res.render('explore', { blogs: postRes });
            })
            .catch((err) => {
                console.error(err);
                res.redirect('/dashboard'); 
            });
    } else {
        res.render('explore');
    }
})


app.get('/blog/:id',(req,res)=>{
    if (!req.sessionCookie || !req.sessionCookie.user) {
        return res.status(403).send('You must be logged in to see blogs');
    }
    if (req.sessionCookie && req.sessionCookie.user) {
        Post.findById(req.params.id)  
            .then((postRes) => {
                console.log(postRes);
                res.render('readmore', { post: postRes });
            })
            .catch((err) => {
                console.error(err);
                res.redirect('/dashboard'); 
            });
    } else {
        res.render('explore');
    }
})


app.get('/profile/:userEmail', (req, res) => {
    const targetUserEmail = req.params.userEmail; 
    const currentUserEmail = req.sessionCookie.user.email;  
    Profile.findOne({ email: targetUserEmail })
        .then(targetUser => {
            if (!targetUser) {
                return res.status(404).send('User not found');
            }
            return Profile.findOne({ email: currentUserEmail })
                .then(currentUser => {
                    if (!currentUser) {
                        return res.status(404).send('Current user not found');
                    }
                    const isFriend = currentUser.friends.includes(targetUserEmail);
                    return Post.find({ username: targetUser.username }).sort({ uploadDate: -1 }).limit(3)
                        .then(posts => {
                            res.render('viewprofile', { 
                                user: targetUser, 
                                posts: posts, 
                                isFriend: isFriend 
                            });
                        });
                });
        })
        .catch(err => {
            console.error(err);
            res.status(500).send('Error fetching profile or posts');
        });
});


app.post('/blog/:postId/like', (req, res) => {
    const postId = req.params.postId;
    const userEmail = req.sessionCookie.user.email;
    Post.findById(postId)
        .then((post) => {
            if (!post) {
                return res.status(404).send('Post not found.');
            }
            if (post.likes.includes(userEmail)) {
                post.likes.pull(userEmail);
            } else {
                post.likes.addToSet(userEmail);
                post.dislikes.pull(userEmail);
            }
            return post.save();
        })
        .then(() => {
            res.redirect(`/blog/${postId}`);
        })
        .catch((err) => {
            console.error(err);
            res.status(500).send('Error liking the post.');
        });
});


app.post('/blog/:postId/dislike', (req, res) => {
    const postId = req.params.postId;
    const userEmail = req.sessionCookie.user.email;
    Post.findById(postId)
        .then((post) => {
            if (!post) {
                return res.status(404).send('Post not found.');
            }
            if (post.dislikes.includes(userEmail)) {
                post.dislikes.pull(userEmail);
            } else {
                post.dislikes.addToSet(userEmail);
                post.likes.pull(userEmail);
            }
            return post.save();
        })
        .then(() => {
            res.redirect(`/blog/${postId}`);
        })
        .catch((err) => {
            console.error(err);
            res.status(500).send('Error disliking the post.');
        });
});

app.post('/profile/:email/add-friend', (req, res) => {
    const userEmail = req.sessionCookie.user.email;  
    const profileEmail = req.params.email;  
    Profile.findOne({ email: userEmail })
        .then((profile) => {
            if (!profile) {
                return res.status(404).send('Profile not found.');
            }
            if (!profile.friends.includes(profileEmail)) {
                profile.friends.push(profileEmail);
                return profile.save();
            } else {
                res.redirect(`/profile/${profileEmail}`);
            }
        })
        .then(() => {
            res.redirect(`/profile/${profileEmail}`);
        })
        .catch((err) => {
            console.error(err);
            res.status(500).send('Error adding friend.');
        });
});

app.post('/profile/:email/remove-friend', (req, res) => {
    const userEmail = req.sessionCookie.user.email;  
    const profileEmail = req.params.email; 
    Profile.findOne({ email: userEmail })
        .then((profile) => {
            if (!profile) {
                return res.status(404).send('Profile not found.');
            }
            const friendIndex = profile.friends.indexOf(profileEmail);
            if (friendIndex > -1) {
                profile.friends.splice(friendIndex, 1);
                return profile.save();
            } else {
                res.redirect(`/profile/${profileEmail}`);
            }
        })
        .then(() => {
            res.redirect(`/profile/${profileEmail}`);
        })
        .catch((err) => {
            console.error(err);
            res.status(500).send('Error removing friend.');
        });
});

// Fetch Friends List
app.get('/friends', (req, res) => {
    const currentUserEmail = req.sessionCookie.user.email;
    Profile.findOne({ email: currentUserEmail })
        .then(currentUser => {
            if (!currentUser) {
                return res.status(404).send('User not found');
            }
            const friendsEmails = currentUser.friends;
            return Profile.find({ email: { $in: friendsEmails } })
                .then(friends => {
                    res.render('friendslist', { friends });
                });
        })
        .catch(err => {
            console.error(err);
            res.status(500).send('Error fetching friends list');
        });
});

// Search Friends
app.get('/friends/search', (req, res) => {
    const currentUserEmail = req.sessionCookie.user.email;
    const searchQuery = req.query.query;

    if (!searchQuery) {
        return res.redirect('/friends'); // Redirect to the main friends list if no query is provided
    }

    Profile.find({
        username: { $regex: new RegExp(searchQuery, 'i') }, // Case-insensitive regex match
        email: { $ne: currentUserEmail } // Exclude current user
    })
        .then(friends => {
            res.render('friendslist', { friends });
        })
        .catch(err => {
            console.error(err);
            res.status(500).send('Error searching friends');
        });
});


app.get('/logout',(req,res)=>{
    req.sessionCookie.reset();
    res.redirect('/');
})


app.listen(config.port, config.host, (err)=>{
    if(err) console.log("Error:",err);
    else console.log("Listening on port: localhost:1010");
})