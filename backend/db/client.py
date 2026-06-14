"""
Prisma async client singleton.
Full wiring to FastAPI lifespan in task 4.1.
"""
from prisma import Prisma

# Shared async Prisma client instance
prisma = Prisma()
