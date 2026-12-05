import mongoose, { Schema, Document } from 'mongoose';
import bcrypt from 'bcrypt';

const SALT_ROUNDS = 10;

export interface IUser extends Document {
    email: string;
    password?: string;
    name: string;
    fullname: string;
    role: 'user' | 'admin' | 'finance' | 'vendor' | 'guest' | 'government';
    type: 'individual' | 'corporate' | 'government' | 'other';
    bankInfo: {
        bank: string;
        accountNo: string;
        name: string;
    }[];
    deposit: {
        total: number;
        detail: {
            sign: '+' | '-';
            amount: number;
            note: string;
            date: Date;
        }[];
    };
    createdAt: Date;
    updatedAt: Date;
    comparePassword(candidatePassword: string): Promise<boolean>;
}

const userSchema = new Schema<IUser>(
    {
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        password: {
            type: String,
            select: false,
        },
        name: {
            type: String,
            default: '',
            trim: true,
        },
        fullname: {
            type: String,
            default: '',
            trim: true,
        },
        role: {
            type: String,
            enum: ['user', 'admin', 'finance', 'vendor', 'guest', 'government'],
            default: 'user',
        },
        type: {
            type: String,
            enum: ['individual', 'corporate', 'government', 'other'],
            default: 'individual',
        },
        bankInfo: [
            {
                bank: { type: String, default: '', trim: true },
                accountNo: { type: String, default: '', trim: true },
                name: { type: String, default: '', trim: true },
            },
        ],
        deposit: {
            total: { type: Number, default: 0 },
            detail: [
                {
                    sign: { type: String, enum: ['+', '-'], default: '+' },
                    amount: { type: Number, default: 0 },
                    note: { type: String, default: '' },
                    date: { type: Date, default: Date.now },
                },
            ],
        },
    },
    {
        timestamps: true,
    }
);

// Hash password before saving
userSchema.pre('save', async function (next) {
    if (!this.isModified('password')) {
        return next();
    }
    this.password = await bcrypt.hash(this.password, SALT_ROUNDS);
    next();
});

// Compare password method
userSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
    if (!this.password) {
        return false;
    }
    return await bcrypt.compare(candidatePassword, this.password);
};

export const User = mongoose.model<IUser>('User', userSchema);