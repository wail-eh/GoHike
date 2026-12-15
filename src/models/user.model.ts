/**
 * user.model.ts
 * 
 * This is the User model. In a real project you would use an Object Relational Mapping
 * or specify the database schema. In this example we simply use an interface to indicate
 * how a 'User' should look like.
 */

export interface User {
    firstname: string;
    lastname: string;
    username: string;
    password: string;
    email: string;
    gender: 'male' | 'female' | 'unspecified';
    birthday: Date;
}
