from setuptools import setup, find_packages

setup(
    name="ml-task-estimator",
    version="1.0.0",
    packages=find_packages(),
    install_requires=[
        "fastapi>=0.111.0",
        "uvicorn>=0.30.0",
        "catboost>=1.2.0",
        "scikit-learn>=1.5.0",
        "pandas>=2.2.0",
        "numpy>=1.26.0",
        "pydantic>=2.7.0",
        "httpx>=0.27.0",
        "sentence-transformers>=3.0.0",
    ],
)
