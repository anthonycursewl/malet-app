export interface VerificationTypePrimitive {
    id: string;
    type: string;
    icon_url: string;
}

export interface UserPrimitives {
    id: string;
    name: string;
    username: string;
    email: string;
    created_at: Date;
    password: string;
    avatar_url?: string;
    banner_url?: string;
    verified: boolean;
    verification_type_id?: string | null;
    verification_type?: VerificationTypePrimitive | null;
    /** `true` cuando el correo fue confirmado por el usuario. */
    email_verified?: boolean;
    /** Fecha ISO en la que se confirmó el correo, si existe. */
    email_verified_at?: string | null;
}


