variable "aws_region" {
  description = "AWS region to deploy into"
  type        = string
  default     = "us-east-1"
}

variable "project_name" {
  description = "Name prefix used for all resources"
  type        = string
  default     = "devsecops-three-tier"
}

variable "instance_type" {
  description = "EC2 instance type (8 GB RAM, free-tier eligible)"
  type        = string
  default     = "m7i-flex.large"
}

variable "root_volume_size" {
  description = "Root EBS gp3 volume size in GB"
  type        = number
  default     = 50
}

variable "key_name" {
  description = "Name of the EC2 key pair to create from the local public key"
  type        = string
  default     = "haha-devsecops"
}

variable "public_key_path" {
  description = "Path to the PUBLIC key derived from haha.pem (never the private key)"
  type        = string
  default     = "~/.ssh/haha.pub"
}

variable "admin_cidr" {
  description = "CIDR allowed to SSH (your public IP /32). Admin tools are reached only through SSH tunnels."
  type        = string
}

variable "app_cidr" {
  description = "CIDR allowed to reach the web application on port 80"
  type        = string
  default     = "0.0.0.0/0"
}
