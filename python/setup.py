"""
Ngentix Platform SDK - Python Package Setup
"""

from setuptools import setup, find_packages
from pathlib import Path

# Read the README file
readme_file = Path(__file__).parent.parent / "README.md"
long_description = readme_file.read_text(encoding="utf-8") if readme_file.exists() else ""

setup(
    name="ngentix",
    version="1.0.0",
    description="Official Python SDK for the Ngentix Platform",
    long_description=long_description,
    long_description_content_type="text/markdown",
    author="Ngentix, Inc.",
    author_email="support@ngentix.ai",
    url="https://github.com/ngentix/platform-sdk",
    project_urls={
        "Documentation": "https://docs.ngentix.ai",
        "Source": "https://github.com/ngentix/platform-sdk",
        "Issues": "https://github.com/ngentix/platform-sdk/issues",
    },
    packages=find_packages(),
    python_requires=">=3.10",
    install_requires=[
        "httpx>=0.24.0",
        "pydantic>=2.0.0",
        "python-dateutil>=2.8.0",
    ],
    extras_require={
        "dev": [
            "pytest>=7.0.0",
            "pytest-asyncio>=0.21.0",
            "pytest-cov>=4.0.0",
            "black>=23.0.0",
            "isort>=5.12.0",
            "mypy>=1.0.0",
            "ruff>=0.0.260",
        ],
    },
    classifiers=[
        "Development Status :: 4 - Beta",
        "Intended Audience :: Developers",
        "License :: OSI Approved :: MIT License",
        "Programming Language :: Python :: 3",
        "Programming Language :: Python :: 3.10",
        "Programming Language :: Python :: 3.11",
        "Programming Language :: Python :: 3.12",
        "Topic :: Software Development :: Libraries :: Python Modules",
        "Topic :: Internet :: WWW/HTTP",
    ],
    keywords="ngentix sdk api platform automation workflow",
    license="MIT",
    include_package_data=True,
    zip_safe=False,
)
