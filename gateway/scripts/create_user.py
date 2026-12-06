"""Provision a user through trusted database access and an interactive terminal."""

import argparse
from getpass import getpass
from uuid import uuid4

from pydantic import ValidationError
from sqlalchemy.exc import IntegrityError

from auth_models import User
from database import SessionLocal
from schemas.auth import LoginRequest
from services.auth import password_hasher


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("email")
    parser.add_argument("--role", required=True, choices=["admin", "developer", "viewer"])
    args = parser.parse_args()
    password = getpass("Password (at least 12 characters): ")
    if password != getpass("Confirm password: ") or len(password) < 12:
        parser.exit(1, "Passwords must match and contain at least 12 characters.\n")
    try:
        credentials = LoginRequest(email=args.email, password=password)
    except ValidationError:
        parser.exit(1, "Invalid email or password length.\n")
    with SessionLocal() as db:
        db.add(User(
            id=str(uuid4()), email=credentials.email, role=args.role,
            password_hash=password_hasher.hash(credentials.password),
        ))
        try:
            db.commit()
        except IntegrityError:
            parser.exit(1, "User could not be created. Check for an existing email.\n")
    print("User created.")


if __name__ == "__main__":
    main()
