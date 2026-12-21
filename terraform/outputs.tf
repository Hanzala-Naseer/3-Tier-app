output "instance_id" {
  value = aws_instance.this.id
}

output "public_ip" {
  value = aws_instance.this.public_ip
}

output "public_dns" {
  value = aws_instance.this.public_dns
}

output "ami_id" {
  value = data.aws_ami.ubuntu.id
}

output "security_group_id" {
  value = aws_security_group.this.id
}

output "app_url" {
  value = "http://${aws_instance.this.public_ip}"
}

output "ssh_command" {
  value = "ssh -i ~/.ssh/haha.pem ubuntu@${aws_instance.this.public_ip}"
}
