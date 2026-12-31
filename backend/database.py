"""
Database Helper Module for CivicTrack
Manages MySQL connection and parameterized query execution.
Beginner-friendly: Returns query results as Python dictionaries.
"""

import mysql.connector
from mysql.connector import Error
from config import Config

def get_connection(with_database=True):
    """
    Establish and return a MySQL connection.
    If with_database is False, connects to the server without selecting a database
    (useful for creating the database initially).
    """
    config = {
        'host': Config.DB_HOST,
        'port': Config.DB_PORT,
        'user': Config.DB_USER,
        'password': Config.DB_PASSWORD,
    }
    if with_database:
        config['database'] = Config.DB_NAME

    try:
        connection = mysql.connector.connect(**config)
        return connection
    except Error as e:
        print(f"[Database Error] Connection failed: {e}")
        return None

def execute_query(query, params=None, commit=True):
    """
    Execute INSERT, UPDATE, or DELETE query with parameterized inputs.
    Returns:
      lastrowid for INSERT statements, or
      affected rows count for UPDATE/DELETE, or
      None on error.
    """
    connection = get_connection()
    if not connection:
        return None

    cursor = None
    try:
        cursor = connection.cursor()
        cursor.execute(query, params or ())
        if commit:
            connection.commit()
        
        # If an INSERT was executed, return the new auto-increment ID
        if cursor.lastrowid:
            return cursor.lastrowid
        return cursor.rowcount
    except Error as e:
        print(f"[Database Error] Query execution failed: {e}\nQuery: {query}\nParams: {params}")
        if commit and connection:
            connection.rollback()
        return None
    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()

def fetch_one(query, params=None):
    """
    Execute a SELECT query and return a single row as a dictionary.
    Returns None if no matching row is found or if an error occurs.
    """
    connection = get_connection()
    if not connection:
        return None

    cursor = None
    try:
        cursor = connection.cursor(dictionary=True)
        cursor.execute(query, params or ())
        row = cursor.fetchone()
        return row
    except Error as e:
        print(f"[Database Error] fetch_one failed: {e}\nQuery: {query}")
        return None
    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()

def fetch_all(query, params=None):
    """
    Execute a SELECT query and return all matching rows as a list of dictionaries.
    Returns empty list [] on error or when no rows match.
    """
    connection = get_connection()
    if not connection:
        return []

    cursor = None
    try:
        cursor = connection.cursor(dictionary=True)
        cursor.execute(query, params or ())
        rows = cursor.fetchall()
        return rows
    except Error as e:
        print(f"[Database Error] fetch_all failed: {e}\nQuery: {query}")
        return []
    finally:
        if cursor:
            cursor.close()
        if connection:
            connection.close()

def init_db(schema_path=None):
    """
    Initialize database and tables from schema.sql.
    Safe to re-run: Won't delete existing data.
    """
    import os
    if not schema_path:
        schema_path = os.path.join(os.path.dirname(__file__), "schema.sql")

    # 1. Connect without selecting database to create database if it doesn't exist
    conn = get_connection(with_database=False)
    if not conn:
        print(f"Could not connect to MySQL server at {Config.DB_HOST}:{Config.DB_PORT}. Check credentials in .env.")
        return False

    cursor = conn.cursor()
    try:
        cursor.execute(f"CREATE DATABASE IF NOT EXISTS {Config.DB_NAME};")
        conn.commit()
    except Error as e:
        print(f"Error creating database: {e}")
        return False
    finally:
        cursor.close()
        conn.close()

    # 2. Now connect with database selected and execute table creation
    conn = get_connection(with_database=True)
    if not conn:
        return False

    cursor = conn.cursor()
    try:
        with open(schema_path, "r", encoding="utf-8") as f:
            sql_script = f.read()

        # Split commands on semicolon
        commands = [cmd.strip() for cmd in sql_script.split(";") if cmd.strip()]
        for command in commands:
            # Skip USE statement as we already selected the DB
            if command.upper().startswith("USE "):
                continue
            cursor.execute(command)
        conn.commit()
        print(f"Database '{Config.DB_NAME}' initialized successfully.")
        return True
    except Error as e:
        print(f"Error executing schema script: {e}")
        return False
    finally:
        cursor.close()
        conn.close()
